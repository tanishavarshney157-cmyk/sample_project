import { Router } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { authenticate, optionalAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { validateBody } from '../middleware/validate.js';
import { Cart, Order, OrderStatusHistory, ReturnRequest } from '../models/index.js';
import { createCodOrder } from '../services/orderService.js';
import { restoreStockForOrder } from '../services/inventoryService.js';
import { sendTransactionalEmail } from '../services/emailService.js';
import { sendCreated, sendSuccess } from '../utils/apiResponse.js';
import { AppError } from '../utils/appError.js';

const router = Router();

const createOrderSchema = z.object({
  idempotencyKey: z.string().min(8).max(100).optional(),
  customerInfo: z.object({
    name: z.string().min(2).max(120),
    email: z.string().email(),
    phone: z.string().min(7).max(30),
  }),
  shippingAddress: z.object({
    recipientName: z.string().min(2).max(120),
    phone: z.string().min(7).max(30),
    line1: z.string().min(3).max(200),
    line2: z.string().max(200).optional(),
    city: z.string().min(2).max(80),
    state: z.string().min(2).max(80),
    postalCode: z.string().min(3).max(20),
    countryCode: z.string().length(2),
    countryName: z.string().min(2).max(80),
  }),
  items: z
    .array(
      z.object({
        productId: z.string().min(10),
        variantId: z.string().min(10),
        quantity: z.number().int().min(1).max(20),
      })
    )
    .min(1),
  couponCode: z.string().max(40).optional(),
  displayCurrency: z.enum(['INR', 'USD', 'GBP', 'EUR', 'AED']).optional(),
});

// Place Cash-on-Delivery order
router.post(
  '/',
  optionalAuth,
  validateBody(createOrderSchema),
  asyncHandler(async (req, res) => {
    const order = await createCodOrder({
      ...req.body,
      userId: req.user?.userId,
    });

    // Clear active items from customer/guest cart
    const guestToken = req.headers['x-guest-token'];
    if (req.user) {
      await Cart.updateOne(
        { userId: req.user.userId },
        { $pull: { items: { savedForLater: false } }, $unset: { couponCode: '' } }
      );
    } else if (typeof guestToken === 'string' && guestToken.length >= 8) {
      await Cart.updateOne(
        { guestToken },
        { $pull: { items: { savedForLater: false } }, $unset: { couponCode: '' } }
      );
    }

    sendCreated(res, order, 'Order placed successfully');
  })
);

// Public track order (requires orderNumber + matching email or phone)
router.get(
  '/track',
  asyncHandler(async (req, res) => {
    const orderNumber = String(req.query.orderNumber || '').trim().toUpperCase();
    const contact = String(req.query.contact || '').trim().toLowerCase();

    if (!orderNumber || !contact) {
      throw new AppError('Order number and email or phone are required', 400, 'TRACK_PARAMS_REQUIRED');
    }

    const order = await Order.findOne({ orderNumber }).lean();
    if (!order) {
      throw new AppError('No order found with that reference', 404, 'ORDER_NOT_FOUND');
    }

    const emailMatch = order.customerInfo.email.toLowerCase() === contact;
    const phoneMatch = order.customerInfo.phone.replace(/\s+/g, '') === contact.replace(/\s+/g, '');
    if (!emailMatch && !phoneMatch) {
      throw new AppError('Verification details do not match this order', 403, 'TRACK_AUTH_FAILED');
    }

    const history = await OrderStatusHistory.find({ orderId: order._id })
      .sort({ createdAt: 1 })
      .lean();

    sendSuccess(res, {
      orderNumber: order.orderNumber,
      orderStatus: order.orderStatus,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      placedAt: order.placedAt,
      shipment: order.shipment,
      pricingSummary: order.pricingSummary,
      items: order.items,
      history,
    });
  })
);

// Authenticated customer orders
router.get(
  '/my',
  authenticate,
  asyncHandler(async (req, res) => {
    const orders = await Order.find({ userId: req.user!.userId })
      .sort({ createdAt: -1 })
      .lean();
    sendSuccess(res, orders);
  })
);

router.get(
  '/my/:orderNumber',
  authenticate,
  asyncHandler(async (req, res) => {
    const order = await Order.findOne({
      orderNumber: String(req.params.orderNumber).toUpperCase(),
      userId: req.user!.userId,
    }).lean();

    if (!order) {
      throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');
    }

    const history = await OrderStatusHistory.find({ orderId: order._id })
      .sort({ createdAt: 1 })
      .lean();
    const requests = await ReturnRequest.find({ orderId: order._id }).lean();

    sendSuccess(res, { order, history, requests });
  })
);

router.post(
  '/my/:orderNumber/cancel',
  authenticate,
  validateBody(z.object({ reason: z.string().min(4).max(400) })),
  asyncHandler(async (req, res) => {
    const order = await Order.findOne({
      orderNumber: String(req.params.orderNumber).toUpperCase(),
      userId: req.user!.userId,
    });
    if (!order) throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');

    const cancellable = ['order_placed', 'awaiting_verification', 'confirmed'];
    if (!cancellable.includes(order.orderStatus)) {
      throw new AppError(
        'This order has already entered packing/shipping and cannot be cancelled directly. Please raise a return request.',
        400,
        'CANNOT_CANCEL_DIRECTLY'
      );
    }

    order.orderStatus = 'cancelled';
    await order.save();

    await restoreStockForOrder(
      order.items.map((i) => ({
        productId: String(i.productId),
        variantId: String(i.variantId),
        quantity: i.quantity,
        sku: i.sku,
      })),
      'order_cancelled',
      order.orderNumber,
      req.user!.userId
    );

    await OrderStatusHistory.create({
      orderId: order._id,
      status: 'cancelled',
      paymentStatus: order.paymentStatus,
      note: `Cancelled by customer: ${req.body.reason}`,
      updatedBy: req.user!.userId,
      updatedByName: req.user!.name,
    });

    await ReturnRequest.create({
      requestNumber: `REQ-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      orderId: order._id,
      userId: req.user!.userId,
      type: 'cancellation',
      reason: req.body.reason,
      status: 'completed',
    });

    await sendTransactionalEmail({
      userId: req.user!.userId,
      to: order.customerInfo.email,
      eventType: 'order_cancelled',
      subject: `VASTA Order Cancelled — ${order.orderNumber}`,
      html: `<p>Your order ${order.orderNumber} has been cancelled as requested.</p>`,
      textPreview: `Order ${order.orderNumber} cancelled.`,
    });

    sendSuccess(res, order, 'Order cancelled and inventory restored');
  })
);

export default router;
