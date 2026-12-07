import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface ICoupon extends Document {
  code: string;
  description: string;
  discountType: 'percent' | 'fixed_minor';
  discountValue: number;
  minOrderMinor: number;
  maxDiscountMinor?: number;
  usageLimit: number;
  usedCount: number;
  perUserLimit: number;
  validFrom: Date;
  validUntil: Date;
  applicableCategories: Types.ObjectId[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const couponSchema = new Schema<ICoupon>(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    description: { type: String, default: '' },
    discountType: { type: String, enum: ['percent', 'fixed_minor'], required: true },
    discountValue: { type: Number, required: true, min: 0 },
    minOrderMinor: { type: Number, default: 0, min: 0 },
    maxDiscountMinor: { type: Number, min: 0 },
    usageLimit: { type: Number, default: 1000, min: 1 },
    usedCount: { type: Number, default: 0, min: 0 },
    perUserLimit: { type: Number, default: 2, min: 1 },
    validFrom: { type: Date, required: true },
    validUntil: { type: Date, required: true },
    applicableCategories: [{ type: Schema.Types.ObjectId, ref: 'Category' }],
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

export const Coupon = mongoose.model<ICoupon>('Coupon', couponSchema);
