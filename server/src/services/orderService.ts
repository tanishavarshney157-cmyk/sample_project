import crypto from 'crypto';
import { env } from '../config/env.js';
import {
  Coupon,
  CurrencyRate,
  Order,
  OrderStatusHistory,
  Product,
  ProductVariant,
  Setting,
  ShippingRate,
  ShippingZone,
  type IOrder,
} from '../models/index.js';
import { AppError } from '../utils/appError.js';
import { calculateAuthoritativeUnitPrice, getActiveMetalRatesMap } from './pricingService.js';
import { reserveAndDeductStockAtomic } from './inventoryService.js';
import { sendTransactionalEmail } from './emailService.js';

export interface ShippingQuoteResult {
  serviceable: boolean;
  codEligible: boolean;
  reason?: string;
  zoneId?: string;
  zoneName?: string;
  isInternational: boolean;
  shippingMinor: number;
  codFeeMinor: number;
  estimatedDeliveryText: string;
  courierOptions: string[];
}

export async function evaluateShippingAndCod(params: {
  countryCode: string;
  postalCode: string;
  subtotalMinor: number;
}): Promise<ShippingQuoteResult> {
  const country = params.countryCode.toUpperCase().trim();
  const postal = params.postalCode.trim().toUpperCase();

  const zones = await ShippingZone.find({
    isActive: true,
    countries: country,
  }).lean();

  if (!zones.length) {
    return {
      serviceable: false,
      codEligible: false,
      isInternational: country !== 'IN',
      reason:
        'Delivery is not currently configured for this destination. Please submit an International Concierge Enquiry.',
      shippingMinor: 0,
      codFeeMinor: 0,
      estimatedDeliveryText: 'By bespoke courier arrangement',
      courierOptions: [],
    };
  }

  // Pick best matching zone (prefix match if defined, otherwise country-wide)
  const matchedZone = zones.find((z) => {
    if (z.excludedPostalCodes?.some((ex) => postal.startsWith(ex.toUpperCase()))) {
      return false;
    }
    if (!z.postalCodePrefixes || z.postalCodePrefixes.length === 0) return true;
    return z.postalCodePrefixes.some((pref) => postal.startsWith(pref.toUpperCase()));
  });

  if (!matchedZone) {
    return {
      serviceable: false,
      codEligible: false,
      isInternational: country !== 'IN',
      reason: 'Postal code is outside our currently serviceable delivery zones.',
      shippingMinor: 0,
      codFeeMinor: 0,
      estimatedDeliveryText: 'Unavailable',
      courierOptions: [],
    };
  }

  // Check global COD settings
  const codSetting = await Setting.findOne({ key: 'cod_config' }).lean();
  const codGlobalEnabled = codSetting?.value?.enabled !== false;

  const rates = await ShippingRate.find({
    zoneId: matchedZone._id,
    isActive: true,
    minOrderMinor: { $lte: params.subtotalMinor },
    maxOrderMinor: { $gte: params.subtotalMinor },
  })
    .sort({ rateMinor: 1 })
    .lean();

  const chosenRate = rates[0];
  let shippingMinor = chosenRate ? chosenRate.rateMinor : 0;
  if (
    chosenRate?.freeShippingThresholdMinor &&
    params.subtotalMinor >= chosenRate.freeShippingThresholdMinor
  ) {
    shippingMinor = 0;
  }

  let codEligible = codGlobalEnabled && matchedZone.isCodAllowed;
  let reason: string | undefined;

  if (!matchedZone.isCodAllowed) {
    reason =
      'Cash on Delivery is not supported for this destination. Please contact our concierge for international arrangements.';
  } else if (params.subtotalMinor < matchedZone.codMinOrderMinor) {
    codEligible = false;
    reason = 'Order value is below the minimum COD threshold for this zone.';
  } else if (params.subtotalMinor > matchedZone.codMaxOrderMinor) {
    codEligible = false;
    reason = 'Order value exceeds the maximum COD limit for this zone. Contact VASTA Concierge.';
  }

  return {
    serviceable: true,
    codEligible,
    reason,
    zoneId: String(matchedZone._id),
    zoneName: matchedZone.name,
    isInternational: matchedZone.isInternational,
    shippingMinor,
    codFeeMinor: codEligible ? matchedZone.codFeeMinor : 0,
    estimatedDeliveryText: `${matchedZone.estimatedMinDays}–${matchedZone.estimatedMaxDays} business days`,
    courierOptions: matchedZone.courierOptions || [],
  };
}

export async function validateCouponForSubtotal(
  code: string,
  subtotalMinor: number,
  categoryIds: string[]
): Promise<{
  couponCode: string;
  discountMinor: number;
  description: string;
}> {
  const cleanCode = code.trim().toUpperCase();
  const coupon = await Coupon.findOne({ code: cleanCode, isActive: true });
  if (!coupon) {
    throw new AppError('Coupon code is invalid or inactive', 400, 'INVALID_COUPON');
  }

  const now = new Date();
  if (now < coupon.validFrom || now > coupon.validUntil) {
    throw new AppError('This coupon code has expired or is not yet active', 400, 'COUPON_EXPIRED');
  }

  if (coupon.usedCount >= coupon.usageLimit) {
    throw new AppError('Coupon usage limit has been reached', 400, 'COUPON_LIMIT_REACHED');
  }

  if (subtotalMinor < coupon.minOrderMinor) {
    throw new AppError(
      `Minimum order value of ₹${Math.round(coupon.minOrderMinor / 100)} required for this coupon`,
      400,
      'COUPON_MIN_NOT_MET'
    );
  }

  if (coupon.applicableCategories.length > 0) {
    const allowed = new Set(coupon.applicableCategories.map(String));
    const matchesCategory = categoryIds.some((c) => allowed.has(c));
    if (!matchesCategory) {
      throw new AppError('Coupon is not applicable to the items in your bag', 400, 'COUPON_CATEGORY_MISMATCH');
    }
  }

  let discountMinor = 0;
  if (coupon.discountType === 'percent') {
    discountMinor = Math.round((subtotalMinor * coupon.discountValue) / 100);
    if (coupon.maxDiscountMinor && discountMinor > coupon.maxDiscountMinor) {
      discountMinor = coupon.maxDiscountMinor;
    }
  } else {
    discountMinor = Math.min(subtotalMinor, coupon.discountValue);
  }

  return {
    couponCode: coupon.code,
    discountMinor,
    description: coupon.description,
  };
}

export async function createCodOrder(input: {
  userId?: string;
  idempotencyKey?: string;
  customerInfo: { name: string; email: string; phone: string };
  shippingAddress: {
    recipientName: string;
    phone: string;
    line1: string;
    line2?: string;
    city: string;
    state: string;
    postalCode: string;
    countryCode: string;
    countryName: string;
  };
  items: { productId: string; variantId: string; quantity: number }[];
  couponCode?: string;
  displayCurrency?: 'INR' | 'USD' | 'GBP' | 'EUR' | 'AED';
}): Promise<IOrder> {
  if (input.idempotencyKey) {
    const existing = await Order.findOne({ idempotencyKey: input.idempotencyKey });
    if (existing) {
      return existing;
    }
  }

  if (!input.items || input.items.length === 0) {
    throw new AppError('Your shopping bag is empty', 400, 'EMPTY_ORDER');
  }

  const metalRates = await getActiveMetalRatesMap();
  const orderItems: IOrder['items'] = [];
  const stockDeductions: { productId: string; variantId: string; quantity: number; sku: string }[] = [];
  const categoryIds: string[] = [];

  let subtotalPreTaxMinor = 0;
  let productLevelTaxMinor = 0;

  for (const reqItem of input.items) {
    const product = await Product.findOne({ _id: reqItem.productId, status: 'published' }).lean();
    if (!product) {
      throw new AppError('One or more selected products are unavailable', 404, 'PRODUCT_UNAVAILABLE');
    }
    const variant = await ProductVariant.findOne({
      _id: reqItem.variantId,
      productId: product._id,
      isActive: true,
    }).lean();

    if (!variant) {
      throw new AppError(`Selected variant for ${product.name} is unavailable`, 404, 'VARIANT_UNAVAILABLE');
    }

    if (variant.stockQuantity < reqItem.quantity) {
      throw new AppError(
        `Only ${variant.stockQuantity} unit(s) available for ${product.name}`,
        409,
        'OUT_OF_STOCK'
      );
    }

    const unitBreakdown = await calculateAuthoritativeUnitPrice(product, variant, metalRates);
    const lineTotalMinor = unitBreakdown.finalUnitPriceMinor * reqItem.quantity;

    subtotalPreTaxMinor += (unitBreakdown.subtotalMinor - unitBreakdown.discountMinor) * reqItem.quantity;
    productLevelTaxMinor += unitBreakdown.taxMinor * reqItem.quantity;
    categoryIds.push(String(product.categoryId));

    orderItems.push({
      productId: product._id,
      variantId: variant._id,
      sku: variant.sku,
      name: product.name,
      slug: product.slug,
      image: product.images.find((i) => i.isPrimary)?.url || product.images[0]?.url || '',
      metalColor: variant.metalColor,
      purity: variant.purity,
      size: variant.size,
      quantity: reqItem.quantity,
      unitPriceBreakdown: {
        metalRateMinor: unitBreakdown.metalRateMinor,
        netWeightGrams: unitBreakdown.netWeightGrams,
        metalValueMinor: unitBreakdown.metalValueMinor,
        diamondValueMinor: unitBreakdown.diamondValueMinor,
        makingChargeMinor: unitBreakdown.makingChargeMinor,
        otherChargesMinor: unitBreakdown.otherChargesMinor,
        subtotalMinor: unitBreakdown.subtotalMinor,
        discountMinor: unitBreakdown.discountMinor,
        taxMinor: unitBreakdown.taxMinor,
        finalUnitPriceMinor: unitBreakdown.finalUnitPriceMinor,
      },
      totalLineMinor: lineTotalMinor,
    });

    stockDeductions.push({
      productId: String(product._id),
      variantId: String(variant._id),
      quantity: reqItem.quantity,
      sku: variant.sku,
    });
  }

  const preCouponGrandSubtotal = subtotalPreTaxMinor + productLevelTaxMinor;

  let couponDiscountMinor = 0;
  let appliedCouponCode: string | undefined;
  if (input.couponCode) {
    const validatedCoupon = await validateCouponForSubtotal(
      input.couponCode,
      preCouponGrandSubtotal,
      categoryIds
    );
    couponDiscountMinor = validatedCoupon.discountMinor;
    appliedCouponCode = validatedCoupon.couponCode;
  }

  const postCouponOrderValue = Math.max(0, preCouponGrandSubtotal - couponDiscountMinor);

  const quote = await evaluateShippingAndCod({
    countryCode: input.shippingAddress.countryCode,
    postalCode: input.shippingAddress.postalCode,
    subtotalMinor: postCouponOrderValue,
  });

  if (!quote.serviceable || !quote.codEligible) {
    throw new AppError(
      quote.reason || 'Cash on Delivery is unavailable for this destination or order value.',
      400,
      'COD_NOT_ELIGIBLE'
    );
  }

  const grandTotalMinor = postCouponOrderValue + quote.shippingMinor + quote.codFeeMinor;
  const highValueThresholdMinor = env.HIGH_VALUE_ORDER_THRESHOLD_INR * 100;
  const verificationRequired = grandTotalMinor >= highValueThresholdMinor || quote.isInternational;

  const orderNumber = `VST-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const invoiceNumber = `INV-${orderNumber}`;

  const displayCurrency = input.displayCurrency || 'INR';
  const currencyDoc = await CurrencyRate.findOne({ code: displayCurrency }).lean();
  const displayCurrencyRate = currencyDoc?.rateFromInr ?? 1;

  // Atomic stock deduction before order persistence
  await reserveAndDeductStockAtomic(stockDeductions, orderNumber, input.userId);

  try {
    const initialStatus = verificationRequired ? 'awaiting_verification' : 'order_placed';

    const order = await Order.create({
      orderNumber,
      invoiceNumber,
      idempotencyKey: input.idempotencyKey || undefined,
      userId: input.userId || undefined,
      customerInfo: {
        name: input.customerInfo.name.trim(),
        email: input.customerInfo.email.toLowerCase().trim(),
        phone: input.customerInfo.phone.trim(),
      },
      shippingAddress: {
        ...input.shippingAddress,
        countryCode: input.shippingAddress.countryCode.toUpperCase(),
      },
      items: orderItems,
      displayCurrency,
      displayCurrencyRate,
      pricingSummary: {
        subtotalMinor: subtotalPreTaxMinor,
        couponDiscountMinor,
        shippingMinor: quote.shippingMinor,
        codFeeMinor: quote.codFeeMinor,
        taxMinor: productLevelTaxMinor,
        grandTotalMinor,
      },
      couponCode: appliedCouponCode,
      paymentMethod: 'COD',
      paymentStatus: 'pending',
      orderStatus: initialStatus,
      verificationRequired,
      verificationNote: verificationRequired
        ? 'High-value or international COD order queued for manual concierge verification.'
        : undefined,
      shipment: {
        zoneId: quote.zoneId,
        zoneName: quote.zoneName,
        estimatedDeliveryText: quote.estimatedDeliveryText,
      },
      placedAt: new Date(),
    });

    await OrderStatusHistory.create({
      orderId: order._id,
      status: initialStatus,
      paymentStatus: 'pending',
      note: verificationRequired
        ? 'Order placed via Cash on Delivery; awaiting high-value verification.'
        : 'Order placed via Cash on Delivery.',
    });

    if (appliedCouponCode) {
      await Coupon.updateOne({ code: appliedCouponCode }, { $inc: { usedCount: 1 } });
    }

    // Increment product salesCount
    for (const item of stockDeductions) {
      await Product.updateOne({ _id: item.productId }, { $inc: { salesCount: item.quantity } });
    }

    await sendTransactionalEmail({
      userId: input.userId,
      to: order.customerInfo.email,
      eventType: 'order_confirmation',
      subject: `VASTA Order Confirmation — ${order.orderNumber}`,
      html: `<p>Dear ${order.customerInfo.name},</p><p>Thank you for choosing VASTA. Your Cash on Delivery order <strong>${order.orderNumber}</strong> totaling ₹${(grandTotalMinor / 100).toLocaleString('en-IN')} has been received.</p>`,
      textPreview: `VASTA order ${order.orderNumber} received (COD: ₹${(grandTotalMinor / 100).toLocaleString('en-IN')}).`,
      metadata: { orderNumber: order.orderNumber },
    });

    return order;
  } catch (err) {
    // Restore stock if order document creation fails unexpectedly
    const { restoreStockForOrder } = await import('./inventoryService.js');
    await restoreStockForOrder(stockDeductions, 'order_cancelled', orderNumber);
    throw err;
  }
}
