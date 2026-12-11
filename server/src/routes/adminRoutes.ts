import { Router } from 'express';
import crypto from 'crypto';
import multer from 'multer';
import { z } from 'zod';
import { env } from '../config/env.js';
import { authenticate, requirePermission, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { validateBody } from '../middleware/validate.js';
import {
  AuditLog,
  Banner,
  Category,
  Collection,
  Coupon,
  CurrencyRate,
  Enquiry,
  HomepageSection,
  InventoryLog,
  MetalRate,
  NewsletterSubscriber,
  Order,
  OrderStatusHistory,
  Product,
  ProductVariant,
  ReturnRequest,
  Review,
  Setting,
  ShippingRate,
  ShippingZone,
  SupportTicket,
  User,
} from '../models/index.js';
import { recordAuditLog } from '../services/auditService.js';
import { restoreStockForOrder } from '../services/inventoryService.js';
import { sendTransactionalEmail } from '../services/emailService.js';
import { sendCreated, sendSuccess } from '../utils/apiResponse.js';
import { AppError } from '../utils/appError.js';

const router = Router();

router.use(
  authenticate,
  requireRole('super_admin', 'product_manager', 'order_manager', 'customer_support')
);

// --- 1. Analytics Overview (Real DB Aggregations) ---
router.get(
  '/analytics',
  asyncHandler(async (req, res) => {
    const days = Math.min(365, Math.max(7, Number(req.query.days) || 90));
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const [
      totalOrders,
      totalCustomers,
      totalProducts,
      pendingOrders,
      completedOrders,
      cancelledOrders,
      returnedOrders,
      revenueAgg,
      pendingCodAgg,
      lowStockVariants,
      bestsellingProducts,
      recentOrders,
      monthlySalesAgg,
      categoryPerformanceAgg,
    ] = await Promise.all([
      Order.countDocuments({}),
      User.countDocuments({ roleName: 'customer' }),
      Product.countDocuments({ status: { $ne: 'archived' } }),
      Order.countDocuments({
        orderStatus: { $in: ['order_placed', 'awaiting_verification', 'confirmed', 'processing', 'packed', 'shipped', 'out_for_delivery'] },
      }),
      Order.countDocuments({ orderStatus: 'delivered' }),
      Order.countDocuments({ orderStatus: 'cancelled' }),
      Order.countDocuments({ orderStatus: { $in: ['return_requested', 'returned'] } }),
      Order.aggregate([
        { $match: { orderStatus: 'delivered', paymentStatus: { $in: ['collected', 'reconciled'] } } },
        { $group: { _id: null, totalMinor: { $sum: '$pricingSummary.grandTotalMinor' } } },
      ]),
      Order.aggregate([
        {
          $match: {
            paymentStatus: 'pending',
            orderStatus: { $nin: ['cancelled', 'returned'] },
          },
        },
        { $group: { _id: null, totalMinor: { $sum: '$pricingSummary.grandTotalMinor' }, count: { $sum: 1 } } },
      ]),
      ProductVariant.find({
        isActive: true,
        $expr: { $lte: ['$stockQuantity', '$lowStockThreshold'] },
      })
        .populate('productId', 'name sku slug')
        .limit(15)
        .lean(),
      Product.find({ status: 'published' })
        .sort({ salesCount: -1 })
        .limit(6)
        .select('name sku slug salesCount basePriceMinor images')
        .lean(),
      Order.find({}).sort({ createdAt: -1 }).limit(8).lean(),
      Order.aggregate([
        { $match: { placedAt: { $gte: since }, orderStatus: { $ne: 'cancelled' } } },
        {
          $group: {
            _id: {
              year: { $year: '$placedAt' },
              month: { $month: '$placedAt' },
            },
            revenueMinor: { $sum: '$pricingSummary.grandTotalMinor' },
            orderCount: { $sum: 1 },
          },
        },
        { $sort: { '_id.year': 1, '_id.month': 1 } },
      ]),
      Order.aggregate([
        { $match: { orderStatus: { $ne: 'cancelled' } } },
        { $unwind: '$items' },
        {
          $lookup: {
            from: 'products',
            localField: 'items.productId',
            foreignField: '_id',
            as: 'product',
          },
        },
        { $unwind: { path: '$product', preserveNullAndEmptyArrays: true } },
        {
          $lookup: {
            from: 'categories',
            localField: 'product.categoryId',
            foreignField: '_id',
            as: 'category',
          },
        },
        { $unwind: { path: '$category', preserveNullAndEmptyArrays: true } },
        {
          $group: {
            _id: { $ifNull: ['$category.name', 'Uncategorized'] },
            revenueMinor: { $sum: '$items.totalLineMinor' },
            unitsSold: { $sum: '$items.quantity' },
          },
        },
        { $sort: { revenueMinor: -1 } },
      ]),
    ]);

    const returnRatePercent =
      totalOrders > 0 ? Number(((returnedOrders / totalOrders) * 100).toFixed(2)) : 0;

    sendSuccess(res, {
      kpis: {
        totalOrders,
        totalCustomers,
        totalProducts,
        completedRevenueMinor: revenueAgg[0]?.totalMinor ?? 0,
        pendingCodMinor: pendingCodAgg[0]?.totalMinor ?? 0,
        pendingCodCount: pendingCodAgg[0]?.count ?? 0,
        pendingOrders,
        completedOrders,
        cancelledOrders,
        returnRatePercent,
      },
      lowStockVariants,
      bestsellingProducts,
      recentOrders,
      monthlySales: monthlySalesAgg.map((m) => ({
        month: `${m._id.year}-${String(m._id.month).padStart(2, '0')}`,
        revenueMinor: m.revenueMinor,
        orderCount: m.orderCount,
      })),
      categoryPerformance: categoryPerformanceAgg.map((c) => ({
        category: c._id,
        revenueMinor: c.revenueMinor,
        unitsSold: c.unitsSold,
      })),
    });
  })
);

// --- 2. Products & Inventory Management ---
router.get(
  '/products',
  requirePermission('products:read'),
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
    const search = String(req.query.search || '').trim();
    const filter: Record<string, unknown> = {};
    if (search) {
      const rx = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: rx }, { sku: rx }];
    }
    const [products, total] = await Promise.all([
      Product.find(filter)
        .populate('categoryId', 'name slug')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Product.countDocuments(filter),
    ]);
    const variants = await ProductVariant.find({
      productId: { $in: products.map((p) => p._id) },
    }).lean();

    const mapped = products.map((p) => ({
      ...p,
      variants: variants.filter((v) => String(v.productId) === String(p._id)),
    }));

    sendSuccess(res, mapped, 'Admin products retrieved', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    });
  })
);

router.post(
  '/products',
  requirePermission('products:write'),
  asyncHandler(async (req, res) => {
    const { variants, ...productData } = req.body;
    const product = await Product.create(productData);

    const createdVariants = [];
    if (Array.isArray(variants) && variants.length > 0) {
      for (let idx = 0; idx < variants.length; idx++) {
        const v = variants[idx];
        const created = await ProductVariant.create({
          ...v,
          productId: product._id,
          isDefault: idx === 0 ? true : Boolean(v.isDefault),
        });
        createdVariants.push(created);
        await InventoryLog.create({
          productId: product._id,
          variantId: created._id,
          change: created.stockQuantity,
          previousQty: 0,
          newQty: created.stockQuantity,
          reason: 'initial_stock',
          performedBy: req.user!.userId,
        });
      }
    } else {
      const defaultV = await ProductVariant.create({
        productId: product._id,
        sku: `${product.sku}-YG`,
        metalColor: product.metalColors?.[0] || 'Yellow Gold',
        purity: product.metalPurity || '18K',
        stockQuantity: 5,
        isDefault: true,
      });
      createdVariants.push(defaultV);
    }

    await recordAuditLog({
      req,
      actorEmail: req.user!.email,
      actorRole: req.user!.roleName,
      action: 'PRODUCT_CREATE',
      resourceType: 'Product',
      resourceId: String(product._id),
      summary: `Created product ${product.sku} (${product.name})`,
    });

    sendCreated(res, { product, variants: createdVariants }, 'Product created');
  })
);

router.patch(
  '/products/:id',
  requirePermission('products:write'),
  asyncHandler(async (req, res) => {
    const before = await Product.findById(req.params.id).lean();
    if (!before) throw new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND');

    const { variants, ...updates } = req.body;
    const updated = await Product.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true }
    );

    if (Array.isArray(variants)) {
      for (const v of variants) {
        if (v._id) {
          await ProductVariant.findByIdAndUpdate(v._id, { $set: v });
        } else {
          await ProductVariant.create({ ...v, productId: req.params.id });
        }
      }
    }

    await recordAuditLog({
      req,
      actorEmail: req.user!.email,
      actorRole: req.user!.roleName,
      action: 'PRODUCT_UPDATE',
      resourceType: 'Product',
      resourceId: String(req.params.id),
      summary: `Updated product ${updated?.sku}`,
      beforeSnapshot: { name: before.name, basePriceMinor: before.basePriceMinor, status: before.status },
      afterSnapshot: { name: updated?.name, basePriceMinor: updated?.basePriceMinor, status: updated?.status },
    });

    sendSuccess(res, updated, 'Product updated');
  })
);

router.delete(
  '/products/:id',
  requirePermission('products:write'),
  asyncHandler(async (req, res) => {
    const archived = await Product.findByIdAndUpdate(
      req.params.id,
      { $set: { status: 'archived' } },
      { new: true }
    );
    if (!archived) throw new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND');
    await recordAuditLog({
      req,
      actorEmail: req.user!.email,
      actorRole: req.user!.roleName,
      action: 'PRODUCT_ARCHIVE',
      resourceType: 'Product',
      resourceId: String(req.params.id),
      summary: `Archived product ${archived.sku}`,
    });
    sendSuccess(res, archived, 'Product archived');
  })
);

// CSV Export & Import
router.get(
  '/products/export/csv',
  requirePermission('products:read'),
  asyncHandler(async (_req, res) => {
    const products = await Product.find({}).populate('categoryId', 'slug').lean();
    const header = 'sku,name,slug,categorySlug,gender,metalType,metalPurity,netWeightGrams,basePriceInr,discountPercent,status\n';
    const rows = products
      .map((p) => {
        const catSlug = (p.categoryId as { slug?: string } | null)?.slug || '';
        return `"${p.sku}","${p.name.replace(/"/g, '""')}","${p.slug}","${catSlug}","${p.gender}","${p.metalType}","${p.metalPurity}",${p.netWeightGrams},${p.basePriceMinor / 100},${p.discountPercent},"${p.status}"`;
      })
      .join('\n');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="vasta-products-export.csv"');
    res.send(header + rows);
  })
);

router.post(
  '/products/import/csv',
  requirePermission('products:write'),
  validateBody(z.object({ csvText: z.string().min(10) })),
  asyncHandler(async (req, res) => {
    const lines = String(req.body.csvText).split(/\r?\n/).filter((l) => l.trim());
    if (lines.length < 2) throw new AppError('CSV must include header and at least one row', 400, 'EMPTY_CSV');

    const defaultCategory = await Category.findOne({ isActive: true });
    let imported = 0;

    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(',').map((c) => c.replace(/^"|"$/g, '').trim());
      if (cols.length < 9 || !cols[0] || !cols[1]) continue;
      const [sku, name, slug, catSlug, gender, metalType, metalPurity, weightStr, priceInrStr] = cols;
      const category = (await Category.findOne({ slug: catSlug })) || defaultCategory;
      if (!category) continue;

      const existing = await Product.findOne({ sku: sku.toUpperCase() });
      if (existing) continue;

      const prod = await Product.create({
        sku: sku.toUpperCase(),
        name,
        slug: slug || name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        shortDescription: `${name} crafted in ${metalPurity} ${metalType}.`,
        description: `${name} — imported via VASTA catalogue CSV manager.`,
        categoryId: category._id,
        gender: (['women', 'men', 'unisex'].includes(gender) ? gender : 'women') as 'women',
        pricingMode: 'fixed',
        basePriceMinor: Math.round((Number(priceInrStr) || 45000) * 100),
        metalType: (['Gold', 'Diamond', 'Platinum', 'Gold & Diamond'].includes(metalType) ? metalType : 'Gold') as 'Gold',
        metalPurity: (['14K', '18K', '22K', '24K', 'Platinum'].includes(metalPurity) ? metalPurity : '22K') as '22K',
        netWeightGrams: Number(weightStr) || 5,
        grossWeightGrams: (Number(weightStr) || 5) + 0.3,
        images: [{ url: '/images/products/emerald-necklace.png', alt: name, isPrimary: true }],
      });
      await ProductVariant.create({
        productId: prod._id,
        sku: `${prod.sku}-DEF`,
        metalColor: 'Yellow Gold',
        purity: prod.metalPurity,
        stockQuantity: 5,
        isDefault: true,
      });
      imported++;
    }

    sendCreated(res, { imported }, `Imported ${imported} product(s)`);
  })
);

// Inventory Adjustments & Logs
router.post(
  '/inventory/adjust',
  requirePermission('inventory:write'),
  validateBody(
    z.object({
      variantId: z.string().min(10),
      delta: z.number().int(),
      reason: z.enum(['restock', 'manual_adjustment', 'damage_writeoff']),
      note: z.string().max(300).optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    const variant = await ProductVariant.findById(req.body.variantId);
    if (!variant) throw new AppError('Variant not found', 404, 'VARIANT_NOT_FOUND');

    const nextQty = variant.stockQuantity + req.body.delta;
    if (nextQty < 0) {
      throw new AppError('Inventory adjustment cannot result in negative stock', 400, 'NEGATIVE_STOCK');
    }

    const previousQty = variant.stockQuantity;
    variant.stockQuantity = nextQty;
    await variant.save();

    await InventoryLog.create({
      productId: variant.productId,
      variantId: variant._id,
      change: req.body.delta,
      previousQty,
      newQty: nextQty,
      reason: req.body.reason,
      note: req.body.note,
      performedBy: req.user!.userId,
    });

    sendSuccess(res, variant, 'Inventory updated');
  })
);

router.get(
  '/inventory/logs',
  requirePermission('inventory:read'),
  asyncHandler(async (_req, res) => {
    const logs = await InventoryLog.find({})
      .populate('productId', 'name sku')
      .populate('variantId', 'sku metalColor size')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    sendSuccess(res, logs);
  })
);

// --- 3. Orders Management ---
router.get(
  '/orders',
  requirePermission('orders:read'),
  asyncHandler(async (req, res) => {
    const status = req.query.status ? String(req.query.status) : undefined;
    const search = req.query.search ? String(req.query.search).trim() : undefined;
    const filter: Record<string, unknown> = {};
    if (status && status !== 'all') filter.orderStatus = status;
    if (search) {
      const rx = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ orderNumber: rx }, { 'customerInfo.email': rx }, { 'customerInfo.name': rx }];
    }
    const orders = await Order.find(filter).sort({ createdAt: -1 }).limit(100).lean();
    sendSuccess(res, orders);
  })
);

router.patch(
  '/orders/:orderNumber/status',
  requirePermission('orders:write'),
  validateBody(
    z.object({
      orderStatus: z
        .enum([
          'order_placed',
          'awaiting_verification',
          'confirmed',
          'processing',
          'packed',
          'shipped',
          'out_for_delivery',
          'delivered',
          'cancelled',
          'return_requested',
          'returned',
        ])
        .optional(),
      paymentStatus: z.enum(['pending', 'collected', 'failed', 'reconciled']).optional(),
      courierName: z.string().optional(),
      trackingNumber: z.string().optional(),
      trackingUrl: z.string().optional(),
      exceptionNote: z.string().optional(),
      note: z.string().optional(),
      approveVerification: z.boolean().optional(),
      codReference: z.string().optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    const order = await Order.findOne({ orderNumber: String(req.params.orderNumber).toUpperCase() });
    if (!order) throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');

    const prevStatus = order.orderStatus;

    if (req.body.approveVerification) {
      order.verificationApprovedBy = req.user!.userId as never;
      order.verificationApprovedAt = new Date();
      if (order.orderStatus === 'awaiting_verification') {
        order.orderStatus = 'confirmed';
      }
    }

    if (req.body.orderStatus) {
      order.orderStatus = req.body.orderStatus;
      if (req.body.orderStatus === 'shipped' && !order.shipment.shippedAt) {
        order.shipment.shippedAt = new Date();
      }
      if (req.body.orderStatus === 'delivered' && !order.shipment.deliveredAt) {
        order.shipment.deliveredAt = new Date();
      }
      if (
        (req.body.orderStatus === 'cancelled' || req.body.orderStatus === 'returned') &&
        prevStatus !== 'cancelled' &&
        prevStatus !== 'returned'
      ) {
        await restoreStockForOrder(
          order.items.map((i) => ({
            productId: String(i.productId),
            variantId: String(i.variantId),
            quantity: i.quantity,
            sku: i.sku,
          })),
          req.body.orderStatus === 'cancelled' ? 'order_cancelled' : 'order_returned',
          order.orderNumber,
          req.user!.userId
        );
      }
    }

    if (req.body.paymentStatus) {
      order.paymentStatus = req.body.paymentStatus;
      if (req.body.paymentStatus === 'collected' && !order.codCollectedAt) {
        order.codCollectedAt = new Date();
        order.codCollectedAmountMinor = order.pricingSummary.grandTotalMinor;
      }
    }

    if (req.body.codReference !== undefined) order.codReference = req.body.codReference;
    if (req.body.courierName !== undefined) order.shipment.courierName = req.body.courierName;
    if (req.body.trackingNumber !== undefined) order.shipment.trackingNumber = req.body.trackingNumber;
    if (req.body.trackingUrl !== undefined) order.shipment.trackingUrl = req.body.trackingUrl;
    if (req.body.exceptionNote !== undefined) order.shipment.exceptionNote = req.body.exceptionNote;

    await order.save();

    await OrderStatusHistory.create({
      orderId: order._id,
      status: order.orderStatus,
      paymentStatus: order.paymentStatus,
      note: req.body.note || `Updated by ${req.user!.name}`,
      updatedBy: req.user!.userId,
      updatedByName: req.user!.name,
    });

    await recordAuditLog({
      req,
      actorEmail: req.user!.email,
      actorRole: req.user!.roleName,
      action: 'ORDER_UPDATE',
      resourceType: 'Order',
      resourceId: order.orderNumber,
      summary: `Order ${order.orderNumber} status=${order.orderStatus}, payment=${order.paymentStatus}`,
    });

    if (req.body.orderStatus && ['confirmed', 'shipped', 'delivered', 'cancelled'].includes(req.body.orderStatus)) {
      await sendTransactionalEmail({
        userId: order.userId ? String(order.userId) : undefined,
        to: order.customerInfo.email,
        eventType: `order_${req.body.orderStatus}`,
        subject: `VASTA Order ${order.orderNumber} — ${req.body.orderStatus.replace(/_/g, ' ').toUpperCase()}`,
        html: `<p>Your order <strong>${order.orderNumber}</strong> is now <strong>${req.body.orderStatus.replace(/_/g, ' ')}</strong>.</p>`,
        textPreview: `Order ${order.orderNumber} updated to ${req.body.orderStatus}.`,
      });
    }

    sendSuccess(res, order, 'Order updated');
  })
);

router.post(
  '/orders/:orderNumber/notes',
  requirePermission('orders:write'),
  validateBody(z.object({ note: z.string().min(2).max(500) })),
  asyncHandler(async (req, res) => {
    const order = await Order.findOneAndUpdate(
      { orderNumber: String(req.params.orderNumber).toUpperCase() },
      {
        $push: {
          internalNotes: {
            note: req.body.note,
            addedByName: req.user!.name,
            createdAt: new Date(),
          },
        },
      },
      { new: true }
    );
    if (!order) throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');
    sendSuccess(res, order, 'Internal note added');
  })
);

// --- 4. Customers ---
router.get(
  '/customers',
  asyncHandler(async (_req, res) => {
    const customers = await User.find({ roleName: 'customer' })
      .select('name email phone emailVerified phoneVerified status preferredCountry createdAt lastLoginAt')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    sendSuccess(res, customers);
  })
);

router.patch(
  '/customers/:id/status',
  requireRole('super_admin', 'customer_support'),
  validateBody(z.object({ status: z.enum(['active', 'suspended', 'deactivated']) })),
  asyncHandler(async (req, res) => {
    const updated = await User.findOneAndUpdate(
      { _id: req.params.id, roleName: 'customer' },
      { $set: { status: req.body.status } },
      { new: true }
    ).select('name email status');
    if (!updated) throw new AppError('Customer not found', 404, 'CUSTOMER_NOT_FOUND');
    await recordAuditLog({
      req,
      actorEmail: req.user!.email,
      actorRole: req.user!.roleName,
      action: 'CUSTOMER_STATUS_UPDATE',
      resourceType: 'User',
      resourceId: String(req.params.id),
      summary: `Set customer ${updated.email} status to ${req.body.status}`,
    });
    sendSuccess(res, updated, 'Customer status updated');
  })
);

// --- 5. Coupons, Shipping, Metal Rates, Currencies ---
router.get('/coupons', asyncHandler(async (_req, res) => sendSuccess(res, await Coupon.find({}).sort({ createdAt: -1 }).lean())));
router.post('/coupons', asyncHandler(async (req, res) => sendCreated(res, await Coupon.create(req.body))));
router.patch('/coupons/:id', asyncHandler(async (req, res) => sendSuccess(res, await Coupon.findByIdAndUpdate(req.params.id, { $set: req.body }, { new: true }))));

router.get('/shipping/zones', asyncHandler(async (_req, res) => {
  const [zones, rates] = await Promise.all([ShippingZone.find({}).lean(), ShippingRate.find({}).lean()]);
  sendSuccess(res, { zones, rates });
}));
router.post('/shipping/zones', requirePermission('shipping:write'), asyncHandler(async (req, res) => sendCreated(res, await ShippingZone.create(req.body))));
router.patch('/shipping/zones/:id', requirePermission('shipping:write'), asyncHandler(async (req, res) => sendSuccess(res, await ShippingZone.findByIdAndUpdate(req.params.id, { $set: req.body }, { new: true }))));
router.post('/shipping/rates', requirePermission('shipping:write'), asyncHandler(async (req, res) => sendCreated(res, await ShippingRate.create(req.body))));

router.post(
  '/metal-rates',
  requirePermission('metal_rates:write'),
  validateBody(
    z.object({
      purity: z.enum(['14K', '18K', '22K', '24K', 'Platinum']),
      ratePerGramInr: z.number().positive(),
      sourceNote: z.string().optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    await MetalRate.updateMany({ purity: req.body.purity, isActive: true }, { $set: { isActive: false } });
    const created = await MetalRate.create({
      metalType: req.body.purity === 'Platinum' ? 'Platinum' : 'Gold',
      purity: req.body.purity,
      ratePerGramMinor: Math.round(req.body.ratePerGramInr * 100),
      effectiveDate: new Date(),
      sourceNote: req.body.sourceNote || 'Updated by admin',
      isDemoRate: false,
      isActive: true,
      updatedBy: req.user!.userId,
    });
    await recordAuditLog({
      req,
      actorEmail: req.user!.email,
      actorRole: req.user!.roleName,
      action: 'METAL_RATE_UPDATE',
      resourceType: 'MetalRate',
      resourceId: String(created._id),
      summary: `Updated ${req.body.purity} rate to ₹${req.body.ratePerGramInr}/g`,
    });
    sendCreated(res, created, 'Metal rate updated');
  })
);

router.patch(
  '/currencies/:code',
  requireRole('super_admin'),
  asyncHandler(async (req, res) => {
    const updated = await CurrencyRate.findOneAndUpdate(
      { code: String(req.params.code).toUpperCase() },
      { $set: { ...req.body, updatedBy: req.user!.userId } },
      { new: true }
    );
    if (!updated) throw new AppError('Currency not found', 404, 'CURRENCY_NOT_FOUND');
    sendSuccess(res, updated, 'Currency rate updated');
  })
);

// --- 6. Categories, Collections, CMS, Banners, Sections ---
router.post('/categories', requirePermission('categories:write'), asyncHandler(async (req, res) => sendCreated(res, await Category.create(req.body))));
router.patch('/categories/:id', requirePermission('categories:write'), asyncHandler(async (req, res) => sendSuccess(res, await Category.findByIdAndUpdate(req.params.id, { $set: req.body }, { new: true }))));
router.post('/collections', requirePermission('collections:write'), asyncHandler(async (req, res) => sendCreated(res, await Collection.create(req.body))));
router.patch('/collections/:id', requirePermission('collections:write'), asyncHandler(async (req, res) => sendSuccess(res, await Collection.findByIdAndUpdate(req.params.id, { $set: req.body }, { new: true }))));

router.get('/cms/banners', asyncHandler(async (_req, res) => sendSuccess(res, await Banner.find({}).sort({ displayOrder: 1 }).lean())));
router.post('/cms/banners', asyncHandler(async (req, res) => sendCreated(res, await Banner.create(req.body))));
router.patch('/cms/banners/:id', asyncHandler(async (req, res) => sendSuccess(res, await Banner.findByIdAndUpdate(req.params.id, { $set: req.body }, { new: true }))));

router.get('/cms/sections', asyncHandler(async (_req, res) => sendSuccess(res, await HomepageSection.find({}).sort({ displayOrder: 1 }).lean())));
router.patch('/cms/sections/:key', asyncHandler(async (req, res) => {
  const updated = await HomepageSection.findOneAndUpdate({ key: req.params.key }, { $set: req.body }, { new: true });
  sendSuccess(res, updated, 'Homepage section updated');
}));

router.put(
  '/cms/settings/:key',
  asyncHandler(async (req, res) => {
    const updated = await Setting.findOneAndUpdate(
      { key: req.params.key },
      {
        $set: {
          group: req.body.group || 'brand',
          value: req.body.value,
          isDraftPolicy: Boolean(req.body.isDraftPolicy),
          updatedBy: req.user!.userId,
        },
      },
      { upsert: true, new: true }
    );
    await recordAuditLog({
      req,
      actorEmail: req.user!.email,
      actorRole: req.user!.roleName,
      action: 'CMS_SETTING_UPDATE',
      resourceType: 'Setting',
      resourceId: String(req.params.key),
      summary: `Updated CMS setting ${req.params.key}`,
    });
    sendSuccess(res, updated, 'Setting saved');
  })
);

// --- 7. Reviews, Enquiries, Tickets, Returns, Newsletter, Audit Logs ---
router.get('/reviews', asyncHandler(async (_req, res) => sendSuccess(res, await Review.find({}).populate('productId', 'name sku').sort({ createdAt: -1 }).limit(100).lean())));
router.patch('/reviews/:id', requirePermission('reviews:moderate'), asyncHandler(async (req, res) => {
  const review = await Review.findByIdAndUpdate(req.params.id, { $set: { status: req.body.status, moderationNote: req.body.moderationNote } }, { new: true });
  if (review) {
    const approved = await Review.find({ productId: review.productId, status: 'approved' }).lean();
    const avg = approved.length ? approved.reduce((s, r) => s + r.rating, 0) / approved.length : 0;
    await Product.updateOne({ _id: review.productId }, { $set: { ratingAvg: Number(avg.toFixed(2)), ratingCount: approved.length } });
  }
  sendSuccess(res, review, 'Review moderated');
}));

router.get('/enquiries', asyncHandler(async (_req, res) => sendSuccess(res, await Enquiry.find({}).sort({ createdAt: -1 }).limit(100).lean())));
router.patch('/enquiries/:id', asyncHandler(async (req, res) => sendSuccess(res, await Enquiry.findByIdAndUpdate(req.params.id, { $set: req.body }, { new: true }))));

router.get('/support', asyncHandler(async (_req, res) => sendSuccess(res, await SupportTicket.find({}).populate('userId', 'name email').sort({ updatedAt: -1 }).limit(100).lean())));
router.post('/support/:ticketNumber/reply', asyncHandler(async (req, res) => {
  const ticket = await SupportTicket.findOne({ ticketNumber: String(req.params.ticketNumber).toUpperCase() });
  if (!ticket) throw new AppError('Ticket not found', 404, 'TICKET_NOT_FOUND');
  ticket.messages.push({
    senderRole: 'support',
    senderId: req.user!.userId as never,
    senderName: req.user!.name,
    body: req.body.message,
    createdAt: new Date(),
  });
  if (req.body.status) ticket.status = req.body.status;
  await ticket.save();
  sendSuccess(res, ticket, 'Support reply sent');
}));

router.get('/returns', asyncHandler(async (_req, res) => sendSuccess(res, await ReturnRequest.find({}).populate('orderId', 'orderNumber orderStatus').populate('userId', 'name email').sort({ createdAt: -1 }).lean())));
router.patch('/returns/:id', asyncHandler(async (req, res) => {
  const ret = await ReturnRequest.findByIdAndUpdate(
    req.params.id,
    { $set: { status: req.body.status, adminResponse: req.body.adminResponse, reviewedBy: req.user!.userId, reviewedAt: new Date() } },
    { new: true }
  );
  sendSuccess(res, ret, 'Return request updated');
}));

router.get('/newsletter', asyncHandler(async (_req, res) => sendSuccess(res, await NewsletterSubscriber.find({}).sort({ subscribedAt: -1 }).lean())));
router.get('/audit-logs', requireRole('super_admin'), asyncHandler(async (_req, res) => sendSuccess(res, await AuditLog.find({}).sort({ createdAt: -1 }).limit(150).lean())));

// --- 8. Cloudinary Media Upload ---
const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
    if (allowed.includes(file.mimetype)) cb(null, true);
    else cb(new AppError('Only JPEG, PNG, WebP, or AVIF images up to 5MB are allowed', 400, 'INVALID_FILE_TYPE'));
  },
});

router.post(
  '/upload',
  requirePermission('products:write'),
  uploadMiddleware.single('file'),
  asyncHandler(async (req, res) => {
    if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
      throw new AppError(
        'Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.',
        503,
        'CLOUDINARY_NOT_CONFIGURED'
      );
    }
    if (!req.file) {
      throw new AppError('No image file provided', 400, 'FILE_REQUIRED');
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const folder = 'vasta/products';
    const sigPayload = `folder=${folder}&timestamp=${timestamp}${env.CLOUDINARY_API_SECRET}`;
    const signature = crypto.createHash('sha1').update(sigPayload).digest('hex');

    const formData = new FormData();
    formData.append('file', new Blob([new Uint8Array(req.file.buffer)], { type: req.file.mimetype }), req.file.originalname);
    formData.append('api_key', env.CLOUDINARY_API_KEY);
    formData.append('timestamp', String(timestamp));
    formData.append('folder', folder);
    formData.append('signature', signature);

    const cloudRes = await fetch(
      `https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/image/upload`,
      { method: 'POST', body: formData }
    );
    const cloudJson = (await cloudRes.json()) as { secure_url?: string; public_id?: string; error?: { message?: string } };
    if (!cloudRes.ok || !cloudJson.secure_url) {
      throw new AppError(cloudJson.error?.message || 'Cloudinary upload failed', 502, 'CLOUDINARY_UPLOAD_FAILED');
    }

    await recordAuditLog({
      req,
      actorEmail: req.user!.email,
      actorRole: req.user!.roleName,
      action: 'MEDIA_UPLOAD',
      resourceType: 'CloudinaryAsset',
      resourceId: cloudJson.public_id,
      summary: `Uploaded asset ${cloudJson.public_id}`,
    });

    sendCreated(res, { url: cloudJson.secure_url, publicId: cloudJson.public_id }, 'Image uploaded');
  })
);

export default router;
