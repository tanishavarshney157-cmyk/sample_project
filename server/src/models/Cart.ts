import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface ICartItem {
  productId: Types.ObjectId;
  variantId: Types.ObjectId;
  quantity: number;
  savedForLater: boolean;
  addedAt: Date;
}

export interface ICart extends Document {
  userId?: Types.ObjectId;
  guestToken?: string;
  items: ICartItem[];
  couponCode?: string;
  currencyCode: 'INR' | 'USD' | 'GBP' | 'EUR' | 'AED';
  updatedAt: Date;
  createdAt: Date;
}

const cartSchema = new Schema<ICart>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', sparse: true, unique: true },
    guestToken: { type: String, sparse: true, unique: true },
    items: [
      {
        productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
        variantId: { type: Schema.Types.ObjectId, ref: 'ProductVariant', required: true },
        quantity: { type: Number, required: true, min: 1, max: 20 },
        savedForLater: { type: Boolean, default: false },
        addedAt: { type: Date, default: Date.now },
      },
    ],
    couponCode: { type: String, uppercase: true, trim: true },
    currencyCode: {
      type: String,
      enum: ['INR', 'USD', 'GBP', 'EUR', 'AED'],
      default: 'INR',
    },
  },
  { timestamps: true }
);

export const Cart = mongoose.model<ICart>('Cart', cartSchema);
