import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IProductVariant extends Document {
  productId: Types.ObjectId;
  sku: string;
  metalColor: 'Yellow Gold' | 'Rose Gold' | 'White Gold' | 'Platinum';
  purity: '14K' | '18K' | '22K' | '24K' | 'Platinum';
  size?: string;
  weightGrams?: number;
  priceOverrideMinor?: number;
  stockQuantity: number;
  reservedQuantity: number;
  lowStockThreshold: number;
  isDefault: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const productVariantSchema = new Schema<IProductVariant>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    sku: { type: String, required: true, unique: true, uppercase: true, trim: true },
    metalColor: {
      type: String,
      enum: ['Yellow Gold', 'Rose Gold', 'White Gold', 'Platinum'],
      default: 'Yellow Gold',
    },
    purity: {
      type: String,
      enum: ['14K', '18K', '22K', '24K', 'Platinum'],
      default: '18K',
    },
    size: { type: String, trim: true },
    weightGrams: { type: Number, min: 0 },
    priceOverrideMinor: { type: Number, min: 0 },
    stockQuantity: { type: Number, required: true, min: 0, default: 5 },
    reservedQuantity: { type: Number, required: true, min: 0, default: 0 },
    lowStockThreshold: { type: Number, default: 2, min: 0 },
    isDefault: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

productVariantSchema.index({ productId: 1, metalColor: 1, size: 1 });

export const ProductVariant = mongoose.model<IProductVariant>(
  'ProductVariant',
  productVariantSchema
);
