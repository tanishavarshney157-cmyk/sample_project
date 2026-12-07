import { Router } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { authenticate, optionalAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { validateBody } from '../middleware/validate.js';
import {
  Banner,
  BlogPost,
  CurrencyRate,
  Enquiry,
  HomepageSection,
  MetalRate,
  NewsletterSubscriber,
  Order,
  Product,
  ReturnRequest,
  Review,
  Setting,
  ShippingZone,
  SupportTicket,
} from '../models/index.js';
import { evaluateShippingAndCod, validateCouponForSubtotal } from '../services/orderService.js';
import { sendCreated, sendSuccess } from '../utils/apiResponse.js';
import { AppError } from '../utils/appError.js';

const router = Router();

// --- Shipping & COD ---
router.get(
  '/shipping/zones',
  asyncHandler(async (_req, res) => {
    const zones = await ShippingZone.find({ isActive: true }).sort({ isInternational: 1, name: 1 }).lean();
    sendSuccess(res, zones);
  })
);

router.post(
  '/shipping/quote',
  validateBody(
    z.object({
      countryCode: z.string().length(2),
      postalCode: z.string().min(2).max(20),
      subtotalInr: z.number().min(0).optional(),
      subtotalMinor: z.number().min(0).optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    const subtotalMinor =
      req.body.subtotalMinor ?? Math.round((req.body.subtotalInr ?? 0) * 100);
    const quote = await evaluateShippingAndCod({
      countryCode: req.body.countryCode,
      postalCode: req.body.postalCode,
      subtotalMinor,
    });
    sendSuccess(res, quote);
  })
);

// --- Metal Rates & Currencies ---
router.get(
  '/metal-rates',
  asyncHandler(async (_req, res) => {
    const rates = await MetalRate.find({ isActive: true }).sort({ purity: 1, effectiveDate: -1 }).lean();
    sendSuccess(res, rates);
  })
);

router.get(
  '/currencies',
  asyncHandler(async (_req, res) => {
    const currencies = await CurrencyRate.find({ isActive: true }).sort({ code: 1 }).lean();
    sendSuccess(res, currencies);
  })
);

// --- Coupons ---
router.post(
  '/coupons/validate',
  validateBody(
    z.object({
      code: z.string().min(2),
      subtotalMinor: z.number().min(0),
      categoryIds: z.array(z.string()).default([]),
    })
  ),
  asyncHandler(async (req, res) => {
    const result = await validateCouponForSubtotal(
      req.body.code,
      req.body.subtotalMinor,
      req.body.categoryIds
    );
    sendSuccess(res, result, 'Coupon is valid');
  })
);

// --- Reviews ---
router.get(
  '/reviews/:productId',
  asyncHandler(async (req, res) => {
    const reviews = await Review.find({
      productId: req.params.productId,
      status: 'approved',
    })
      .sort({ createdAt: -1 })
      .lean();
    sendSuccess(res, reviews);
  })
);

router.post(
  '/reviews',
  authenticate,
  validateBody(
    z.object({
      productId: z.string().min(10),
      rating: z.number().int().min(1).max(5),
      title: z.string().min(3).max(140),
      comment: z.string().min(10).max(1500),
    })
  ),
  asyncHandler(async (req, res) => {
    const product = await Product.findById(req.body.productId);
    if (!product) throw new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND');

    const deliveredOrder = await Order.findOne({
      userId: req.user!.userId,
      'items.productId': product._id,
      orderStatus: 'delivered',
    }).lean();

    const review = await Review.create({
      productId: product._id,
      userId: req.user!.userId,
      orderId: deliveredOrder?._id,
      authorName: req.user!.name,
      rating: req.body.rating,
      title: req.body.title,
      comment: req.body.comment,
      isVerifiedPurchase: Boolean(deliveredOrder),
      isSampleDemo: false,
      status: 'pending',
    });

    sendCreated(res, review, 'Thank you. Your review has been submitted for moderation.');
  })
);

// --- Enquiries ---
router.post(
  '/enquiries',
  validateBody(
    z.object({
      type: z.enum(['general', 'product', 'international', 'custom_jewellery']).default('general'),
      name: z.string().min(2).max(120),
      email: z.string().email(),
      phone: z.string().max(30).optional(),
      countryCode: z.string().max(2).optional(),
      productId: z.string().optional(),
      subject: z.string().min(3).max(180),
      message: z.string().min(10).max(3000),
    })
  ),
  asyncHandler(async (req, res) => {
    const enquiry = await Enquiry.create({
      ...req.body,
      enquiryNumber: `ENQ-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
    });
    sendCreated(res, enquiry, 'Your enquiry has been received by VASTA Concierge.');
  })
);

// --- Customer Support Tickets ---
router.get(
  '/support',
  authenticate,
  asyncHandler(async (req, res) => {
    const tickets = await SupportTicket.find({ userId: req.user!.userId })
      .sort({ updatedAt: -1 })
      .lean();
    sendSuccess(res, tickets);
  })
);

router.post(
  '/support',
  authenticate,
  validateBody(
    z.object({
      orderId: z.string().optional(),
      subject: z.string().min(3).max(180),
      category: z.enum(['order', 'delivery', 'product', 'account', 'other']).default('order'),
      priority: z.enum(['low', 'medium', 'high']).default('medium'),
      message: z.string().min(10).max(3000),
    })
  ),
  asyncHandler(async (req, res) => {
    const ticket = await SupportTicket.create({
      ticketNumber: `TKT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      userId: req.user!.userId,
      orderId: req.body.orderId || undefined,
      subject: req.body.subject,
      category: req.body.category,
      priority: req.body.priority,
      messages: [
        {
          senderRole: 'customer',
          senderId: req.user!.userId,
          senderName: req.user!.name,
          body: req.body.message,
        },
      ],
    });
    sendCreated(res, ticket, 'Support ticket created');
  })
);

router.post(
  '/support/:ticketNumber/reply',
  authenticate,
  validateBody(z.object({ message: z.string().min(2).max(3000) })),
  asyncHandler(async (req, res) => {
    const ticket = await SupportTicket.findOne({
      ticketNumber: String(req.params.ticketNumber).toUpperCase(),
      userId: req.user!.userId,
    });
    if (!ticket) throw new AppError('Support ticket not found', 404, 'TICKET_NOT_FOUND');

    ticket.messages.push({
      senderRole: 'customer',
      senderId: req.user!.userId as never,
      senderName: req.user!.name,
      body: req.body.message,
      createdAt: new Date(),
    });
    if (ticket.status === 'waiting_customer') ticket.status = 'open';
    await ticket.save();
    sendSuccess(res, ticket, 'Reply added');
  })
);

// --- Return Requests ---
router.get(
  '/returns',
  authenticate,
  asyncHandler(async (req, res) => {
    const requests = await ReturnRequest.find({ userId: req.user!.userId })
      .populate('orderId', 'orderNumber orderStatus placedAt pricingSummary')
      .sort({ createdAt: -1 })
      .lean();
    sendSuccess(res, requests);
  })
);

router.post(
  '/returns',
  authenticate,
  validateBody(
    z.object({
      orderNumber: z.string().min(4),
      type: z.enum(['cancellation', 'return', 'exchange']),
      reason: z.string().min(5).max(300),
      details: z.string().max(1500).default(''),
    })
  ),
  asyncHandler(async (req, res) => {
    const order = await Order.findOne({
      orderNumber: req.body.orderNumber.toUpperCase(),
      userId: req.user!.userId,
    });
    if (!order) throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');

    const reqDoc = await ReturnRequest.create({
      requestNumber: `RET-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      orderId: order._id,
      userId: req.user!.userId,
      type: req.body.type,
      reason: req.body.reason,
      details: req.body.details,
    });
    if (req.body.type === 'return' && order.orderStatus === 'delivered') {
      order.orderStatus = 'return_requested';
      await order.save();
    }
    sendCreated(res, reqDoc, 'Request submitted to VASTA Concierge');
  })
);

// --- Newsletter ---
router.post(
  '/newsletter/subscribe',
  optionalAuth,
  validateBody(z.object({ email: z.string().email(), source: z.string().optional() })),
  asyncHandler(async (req, res) => {
    const sub = await NewsletterSubscriber.findOneAndUpdate(
      { email: req.body.email.toLowerCase().trim() },
      { $set: { status: 'subscribed', source: req.body.source || 'footer', subscribedAt: new Date() } },
      { upsert: true, new: true }
    );
    sendCreated(res, sub, 'Subscribed to VASTA Private Previews');
  })
);

// --- CMS & Storefront Content ---
router.get(
  '/content/site',
  asyncHandler(async (_req, res) => {
    const [settings, banners, sections] = await Promise.all([
      Setting.find({}).lean(),
      Banner.find({ isActive: true }).sort({ displayOrder: 1 }).lean(),
      HomepageSection.find({}).sort({ displayOrder: 1 }).lean(),
    ]);
    const settingsMap: Record<string, unknown> = {};
    for (const s of settings) {
      settingsMap[s.key] = { ...s.value, isDraftPolicy: s.isDraftPolicy };
    }
    sendSuccess(res, { settings: settingsMap, banners, sections });
  })
);

router.get(
  '/content/blogs',
  asyncHandler(async (_req, res) => {
    const posts = await BlogPost.find({ isPublished: true }).sort({ publishedAt: -1 }).lean();
    sendSuccess(res, posts);
  })
);

router.get(
  '/content/blogs/:slug',
  asyncHandler(async (req, res) => {
    const post = await BlogPost.findOne({ slug: String(req.params.slug).toLowerCase(), isPublished: true }).lean();
    if (!post) throw new AppError('Journal article not found', 404, 'BLOG_NOT_FOUND');
    sendSuccess(res, post);
  })
);

export default router;
