import { Router } from 'express';
import { z } from 'zod';
import { authenticate, optionalAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { validateBody } from '../middleware/validate.js';
import { Cart, Product, ProductVariant, Wishlist, type ICart } from '../models/index.js';
import type { HydratedDocument } from 'mongoose';
import {
  calculateAuthoritativeUnitPrice,
  getActiveMetalRatesMap,
} from '../services/pricingService.js';
import { validateCouponForSubtotal } from '../services/orderService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { AppError } from '../utils/appError.js';

const router = Router();

function getGuestToken(req: { headers: Record<string, unknown> }): string | null {
  const header = req.headers['x-guest-token'];
  return typeof header === 'string' && header.trim().length >= 8 ? header.trim() : null;
}

async function resolveCart(userId?: string, guestToken?: string | null) {
  if (userId) {
    let cart = await Cart.findOne({ userId });
    if (!cart) cart = await Cart.create({ userId, items: [] });
    return cart;
  }
  if (guestToken) {
    let cart = await Cart.findOne({ guestToken });
    if (!cart) cart = await Cart.create({ guestToken, items: [] });
    return cart;
  }
  throw new AppError('Cart session requires authentication or X-Guest-Token header', 400, 'CART_TOKEN_REQUIRED');
}

async function hydrateCart(cartDoc: HydratedDocument<ICart>) {
  const ratesMap = await getActiveMetalRatesMap();
  const activeItems = [];
  const savedItems = [];
  const categoryIds: string[] = [];

  let subtotalPreTaxMinor = 0;
  let taxMinor = 0;

  for (const item of cartDoc.items) {
    const [product, variant] = await Promise.all([
      Product.findOne({ _id: item.productId, status: 'published' }).lean(),
      ProductVariant.findOne({ _id: item.variantId, isActive: true }).lean(),
    ]);
    if (!product || !variant) continue;

    const unitBreakdown = await calculateAuthoritativeUnitPrice(product, variant, ratesMap);
    const hydrated = {
      productId: String(product._id),
      variantId: String(variant._id),
      name: product.name,
      slug: product.slug,
      sku: variant.sku,
      image: product.images.find((i) => i.isPrimary)?.url || product.images[0]?.url || '',
      metalColor: variant.metalColor,
      purity: variant.purity,
      size: variant.size,
      quantity: item.quantity,
      stockQuantity: variant.stockQuantity,
      savedForLater: item.savedForLater,
      unitPriceMinor: unitBreakdown.finalUnitPriceMinor,
      originalUnitPriceMinor: unitBreakdown.originalUnitPriceMinor,
      lineTotalMinor: unitBreakdown.finalUnitPriceMinor * item.quantity,
      unitPriceBreakdown: unitBreakdown,
    };

    if (item.savedForLater) {
      savedItems.push(hydrated);
    } else {
      activeItems.push(hydrated);
      categoryIds.push(String(product.categoryId));
      subtotalPreTaxMinor += (unitBreakdown.subtotalMinor - unitBreakdown.discountMinor) * item.quantity;
      taxMinor += unitBreakdown.taxMinor * item.quantity;
    }
  }

  const grandSubtotal = subtotalPreTaxMinor + taxMinor;
  let couponDiscountMinor = 0;
  let couponMessage: string | undefined;

  if (cartDoc.couponCode && activeItems.length > 0) {
    try {
      const coupon = await validateCouponForSubtotal(cartDoc.couponCode, grandSubtotal, categoryIds);
      couponDiscountMinor = coupon.discountMinor;
      couponMessage = coupon.description;
    } catch {
      cartDoc.couponCode = undefined;
      await cartDoc.save();
    }
  }

  const related = await Product.find({
    status: 'published',
    _id: { $nin: activeItems.map((i) => i.productId) },
    isFeatured: true,
  })
    .limit(4)
    .select('name slug basePriceMinor originalPriceMinor discountPercent images metalPurity')
    .lean();

  return {
    id: String(cartDoc._id),
    items: activeItems,
    savedForLater: savedItems,
    couponCode: cartDoc.couponCode,
    couponMessage,
    summary: {
      itemCount: activeItems.reduce((s, i) => s + i.quantity, 0),
      subtotalPreTaxMinor,
      taxMinor,
      couponDiscountMinor,
      estimatedTotalMinor: Math.max(0, grandSubtotal - couponDiscountMinor),
    },
    recommendations: related,
  };
}

router.get(
  '/cart',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const guestToken = getGuestToken(req);
    if (!req.user && !guestToken) {
      sendSuccess(res, {
        items: [],
        savedForLater: [],
        summary: { itemCount: 0, subtotalPreTaxMinor: 0, taxMinor: 0, couponDiscountMinor: 0, estimatedTotalMinor: 0 },
        recommendations: [],
      });
      return;
    }
    const cart = await resolveCart(req.user?.userId, guestToken);
    sendSuccess(res, await hydrateCart(cart));
  })
);

router.post(
  '/cart/items',
  optionalAuth,
  validateBody(
    z.object({
      productId: z.string().min(10),
      variantId: z.string().min(10),
      quantity: z.number().int().min(1).max(20).default(1),
    })
  ),
  asyncHandler(async (req, res) => {
    const cart = await resolveCart(req.user?.userId, getGuestToken(req));
    const variant = await ProductVariant.findOne({
      _id: req.body.variantId,
      productId: req.body.productId,
      isActive: true,
    }).lean();

    if (!variant) throw new AppError('Product variant not found', 404, 'VARIANT_NOT_FOUND');

    const existing = cart.items.find(
      (i) => String(i.variantId) === req.body.variantId && !i.savedForLater
    );
    const nextQty = (existing ? existing.quantity : 0) + req.body.quantity;
    if (nextQty > variant.stockQuantity) {
      throw new AppError(
        `Only ${variant.stockQuantity} unit(s) currently available in stock`,
        409,
        'INSUFFICIENT_STOCK'
      );
    }

    if (existing) {
      existing.quantity = nextQty;
    } else {
      cart.items.push({
        productId: variant.productId,
        variantId: variant._id,
        quantity: req.body.quantity,
        savedForLater: false,
        addedAt: new Date(),
      });
    }
    await cart.save();
    sendSuccess(res, await hydrateCart(cart), 'Added to your VASTA bag');
  })
);

router.patch(
  '/cart/items/:variantId',
  optionalAuth,
  validateBody(
    z.object({
      quantity: z.number().int().min(1).max(20).optional(),
      savedForLater: z.boolean().optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    const cart = await resolveCart(req.user?.userId, getGuestToken(req));
    const item = cart.items.find((i) => String(i.variantId) === req.params.variantId);
    if (!item) throw new AppError('Cart item not found', 404, 'CART_ITEM_NOT_FOUND');

    if (req.body.quantity !== undefined) {
      const variant = await ProductVariant.findById(item.variantId).lean();
      if (!variant || req.body.quantity > variant.stockQuantity) {
        throw new AppError('Requested quantity exceeds available stock', 409, 'INSUFFICIENT_STOCK');
      }
      item.quantity = req.body.quantity;
    }
    if (req.body.savedForLater !== undefined) {
      item.savedForLater = req.body.savedForLater;
    }
    await cart.save();
    sendSuccess(res, await hydrateCart(cart), 'Bag updated');
  })
);

router.delete(
  '/cart/items/:variantId',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const cart = await resolveCart(req.user?.userId, getGuestToken(req));
    cart.items = cart.items.filter((i) => String(i.variantId) !== req.params.variantId);
    await cart.save();
    sendSuccess(res, await hydrateCart(cart), 'Item removed from bag');
  })
);

router.post(
  '/cart/coupon',
  optionalAuth,
  validateBody(z.object({ code: z.string().min(2).max(40).optional() })),
  asyncHandler(async (req, res) => {
    const cart = await resolveCart(req.user?.userId, getGuestToken(req));
    if (!req.body.code) {
      cart.couponCode = undefined;
      await cart.save();
      sendSuccess(res, await hydrateCart(cart), 'Coupon removed');
      return;
    }
    cart.couponCode = req.body.code.toUpperCase().trim();
    const hydrated = await hydrateCart(cart);
    // Validate strictly
    const categoryIds = (
      await Product.find({ _id: { $in: hydrated.items.map((i) => i.productId) } })
        .select('categoryId')
        .lean()
    ).map((p) => String(p.categoryId));

    await validateCouponForSubtotal(
      cart.couponCode!,
      hydrated.summary.subtotalPreTaxMinor + hydrated.summary.taxMinor,
      categoryIds
    );
    await cart.save();
    sendSuccess(res, await hydrateCart(cart), `Coupon ${cart.couponCode} applied`);
  })
);

router.post(
  '/cart/sync',
  authenticate,
  validateBody(z.object({ guestToken: z.string().min(8) })),
  asyncHandler(async (req, res) => {
    const guestCart = await Cart.findOne({ guestToken: req.body.guestToken });
    const userCart = await resolveCart(req.user!.userId, null);

    if (guestCart && guestCart.items.length > 0) {
      for (const gItem of guestCart.items) {
        const existing = userCart.items.find(
          (u) => String(u.variantId) === String(gItem.variantId) && u.savedForLater === gItem.savedForLater
        );
        if (existing) {
          existing.quantity = Math.min(20, existing.quantity + gItem.quantity);
        } else {
          userCart.items.push(gItem);
        }
      }
      if (!userCart.couponCode && guestCart.couponCode) {
        userCart.couponCode = guestCart.couponCode;
      }
      await userCart.save();
      await guestCart.deleteOne();
    }
    sendSuccess(res, await hydrateCart(userCart), 'Bag synchronized');
  })
);

// Wishlist routes
router.get(
  '/wishlist',
  authenticate,
  asyncHandler(async (req, res) => {
    let wl = await Wishlist.findOne({ userId: req.user!.userId });
    if (!wl) wl = await Wishlist.create({ userId: req.user!.userId, items: [] });

    const products = await Product.find({
      _id: { $in: wl.items.map((i) => i.productId) },
      status: 'published',
    })
      .populate('categoryId', 'name slug')
      .lean();
    const variants = await ProductVariant.find({
      productId: { $in: products.map((p) => p._id) },
      isActive: true,
    }).lean();

    const mapped = products.map((p) => {
      const pVariants = variants.filter((v) => String(v.productId) === String(p._id));
      const wlEntry = wl!.items.find((i) => String(i.productId) === String(p._id));
      return {
        ...p,
        preferredVariantId: wlEntry?.variantId ? String(wlEntry.variantId) : String(pVariants[0]?._id || ''),
        variants: pVariants,
      };
    });

    sendSuccess(res, mapped);
  })
);

router.post(
  '/wishlist/items',
  authenticate,
  validateBody(
    z.object({
      productId: z.string().min(10),
      variantId: z.string().optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    let wl = await Wishlist.findOne({ userId: req.user!.userId });
    if (!wl) wl = await Wishlist.create({ userId: req.user!.userId, items: [] });

    const exists = wl.items.some((i) => String(i.productId) === req.body.productId);
    if (!exists) {
      wl.items.push({
        productId: req.body.productId,
        variantId: req.body.variantId,
        addedAt: new Date(),
      });
      await wl.save();
    }
    sendSuccess(res, { count: wl.items.length }, 'Saved to wishlist');
  })
);

router.delete(
  '/wishlist/items/:productId',
  authenticate,
  asyncHandler(async (req, res) => {
    const wl = await Wishlist.findOne({ userId: req.user!.userId });
    if (wl) {
      wl.items = wl.items.filter((i) => String(i.productId) !== req.params.productId);
      await wl.save();
    }
    sendSuccess(res, { count: wl?.items.length ?? 0 }, 'Removed from wishlist');
  })
);

router.post(
  '/wishlist/move-to-cart/:productId',
  authenticate,
  asyncHandler(async (req, res) => {
    const wl = await Wishlist.findOne({ userId: req.user!.userId });
    const entry = wl?.items.find((i) => String(i.productId) === req.params.productId);
    const variant = entry?.variantId
      ? await ProductVariant.findById(entry.variantId)
      : await ProductVariant.findOne({ productId: req.params.productId, isActive: true });

    if (!variant || variant.stockQuantity < 1) {
      throw new AppError('Item is currently out of stock', 409, 'OUT_OF_STOCK');
    }

    const cart = await resolveCart(req.user!.userId, null);
    const existing = cart.items.find((i) => String(i.variantId) === String(variant._id) && !i.savedForLater);
    if (existing) {
      existing.quantity = Math.min(variant.stockQuantity, existing.quantity + 1);
    } else {
      cart.items.push({
        productId: variant.productId,
        variantId: variant._id,
        quantity: 1,
        savedForLater: false,
        addedAt: new Date(),
      });
    }
    await cart.save();

    if (wl) {
      wl.items = wl.items.filter((i) => String(i.productId) !== req.params.productId);
      await wl.save();
    }
    sendSuccess(res, await hydrateCart(cart), 'Moved from wishlist to bag');
  })
);

export default router;
