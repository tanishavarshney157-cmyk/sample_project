import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type OrderFulfilmentStatus =
  | 'order_placed'
  | 'awaiting_verification'
  | 'confirmed'
  | 'processing'
  | 'packed'
  | 'shipped'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled'
  | 'return_requested'
  | 'returned';

export type CodPaymentStatus = 'pending' | 'collected' | 'failed' | 'reconciled';

export interface IOrderLineItem {
  productId: Types.ObjectId;
  variantId: Types.ObjectId;
  sku: string;
  name: string;
  slug: string;
  image: string;
  metalColor: string;
  purity: string;
  size?: string;
  quantity: number;
  unitPriceBreakdown: {
    metalRateMinor: number;
    netWeightGrams: number;
    metalValueMinor: number;
    diamondValueMinor: number;
    makingChargeMinor: number;
    otherChargesMinor: number;
    subtotalMinor: number;
    discountMinor: number;
    taxMinor: number;
    finalUnitPriceMinor: number;
  };
  totalLineMinor: number;
}

export interface IOrder extends Document {
  orderNumber: string;
  invoiceNumber: string;
  idempotencyKey?: string;
  userId?: Types.ObjectId;
  customerInfo: {
    name: string;
    email: string;
    phone: string;
  };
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
  items: IOrderLineItem[];
  displayCurrency: 'INR' | 'USD' | 'GBP' | 'EUR' | 'AED';
  displayCurrencyRate: number;
  pricingSummary: {
    subtotalMinor: number;
    couponDiscountMinor: number;
    shippingMinor: number;
    codFeeMinor: number;
    taxMinor: number;
    grandTotalMinor: number;
  };
  couponCode?: string;
  paymentMethod: 'COD';
  paymentStatus: CodPaymentStatus;
  codCollectedAmountMinor?: number;
  codCollectedAt?: Date;
  codReference?: string;
  orderStatus: OrderFulfilmentStatus;
  verificationRequired: boolean;
  verificationNote?: string;
  verificationApprovedBy?: Types.ObjectId;
  verificationApprovedAt?: Date;
  shipment: {
    zoneId?: Types.ObjectId;
    zoneName?: string;
    courierName?: string;
    trackingNumber?: string;
    trackingUrl?: string;
    estimatedDeliveryText?: string;
    shippedAt?: Date;
    deliveredAt?: Date;
    exceptionNote?: string;
  };
  internalNotes: { note: string; addedByName: string; createdAt: Date }[];
  placedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const orderSchema = new Schema<IOrder>(
  {
    orderNumber: { type: String, required: true, unique: true, index: true },
    invoiceNumber: { type: String, required: true, unique: true },
    idempotencyKey: { type: String, sparse: true, unique: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    customerInfo: {
      name: { type: String, required: true },
      email: { type: String, required: true, lowercase: true, index: true },
      phone: { type: String, required: true },
    },
    shippingAddress: {
      recipientName: { type: String, required: true },
      phone: { type: String, required: true },
      line1: { type: String, required: true },
      line2: { type: String },
      city: { type: String, required: true },
      state: { type: String, required: true },
      postalCode: { type: String, required: true },
      countryCode: { type: String, required: true, uppercase: true },
      countryName: { type: String, required: true },
    },
    items: [
      {
        productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
        variantId: { type: Schema.Types.ObjectId, ref: 'ProductVariant', required: true },
        sku: { type: String, required: true },
        name: { type: String, required: true },
        slug: { type: String, required: true },
        image: { type: String, default: '' },
        metalColor: { type: String, required: true },
        purity: { type: String, required: true },
        size: { type: String },
        quantity: { type: Number, required: true, min: 1 },
        unitPriceBreakdown: {
          metalRateMinor: { type: Number, required: true },
          netWeightGrams: { type: Number, required: true },
          metalValueMinor: { type: Number, required: true },
          diamondValueMinor: { type: Number, required: true },
          makingChargeMinor: { type: Number, required: true },
          otherChargesMinor: { type: Number, default: 0 },
          subtotalMinor: { type: Number, required: true },
          discountMinor: { type: Number, default: 0 },
          taxMinor: { type: Number, required: true },
          finalUnitPriceMinor: { type: Number, required: true },
        },
        totalLineMinor: { type: Number, required: true },
      },
    ],
    displayCurrency: {
      type: String,
      enum: ['INR', 'USD', 'GBP', 'EUR', 'AED'],
      default: 'INR',
    },
    displayCurrencyRate: { type: Number, default: 1 },
    pricingSummary: {
      subtotalMinor: { type: Number, required: true },
      couponDiscountMinor: { type: Number, default: 0 },
      shippingMinor: { type: Number, default: 0 },
      codFeeMinor: { type: Number, default: 0 },
      taxMinor: { type: Number, required: true },
      grandTotalMinor: { type: Number, required: true },
    },
    couponCode: { type: String },
    paymentMethod: { type: String, enum: ['COD'], default: 'COD' },
    paymentStatus: {
      type: String,
      enum: ['pending', 'collected', 'failed', 'reconciled'],
      default: 'pending',
      index: true,
    },
    codCollectedAmountMinor: { type: Number },
    codCollectedAt: { type: Date },
    codReference: { type: String },
    orderStatus: {
      type: String,
      enum: [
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
      ],
      default: 'order_placed',
      index: true,
    },
    verificationRequired: { type: Boolean, default: false },
    verificationNote: { type: String },
    verificationApprovedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    verificationApprovedAt: { type: Date },
    shipment: {
      zoneId: { type: Schema.Types.ObjectId, ref: 'ShippingZone' },
      zoneName: { type: String },
      courierName: { type: String },
      trackingNumber: { type: String },
      trackingUrl: { type: String },
      estimatedDeliveryText: { type: String },
      shippedAt: { type: Date },
      deliveredAt: { type: Date },
      exceptionNote: { type: String },
    },
    internalNotes: [
      {
        note: { type: String, required: true },
        addedByName: { type: String, required: true },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    placedAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

orderSchema.index({ createdAt: -1 });

export const Order = mongoose.model<IOrder>('Order', orderSchema);
