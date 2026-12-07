import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IProduct extends Document {
  sku: string;
  name: string;
  slug: string;
  shortDescription: string;
  description: string;
  categoryId: Types.ObjectId;
  subcategoryId?: Types.ObjectId;
  collectionIds: Types.ObjectId[];
  gender: 'women' | 'men' | 'unisex';
  pricingMode: 'fixed' | 'calculated';
  basePriceMinor: number;
  originalPriceMinor?: number;
  discountPercent: number;
  metalType: 'Gold' | 'Diamond' | 'Platinum' | 'Gold & Diamond';
  metalPurity: '14K' | '18K' | '22K' | '24K' | 'Platinum';
  metalColors: ('Yellow Gold' | 'Rose Gold' | 'White Gold' | 'Platinum')[];
  netWeightGrams: number;
  grossWeightGrams: number;
  diamondWeightCarats?: number;
  diamondClarity?: string;
  diamondColor?: string;
  diamondCut?: string;
  makingChargeType: 'flat' | 'percent' | 'per_gram';
  makingChargeValueMinor: number;
  stoneChargeMinor: number;
  taxRatePercent: number;
  certification: {
    isVerified: boolean;
    authority?: string;
    hallmarkType?: string;
    note: string;
  };
  careInstructions: string;
  images: { url: string; alt: string; isPrimary?: boolean }[];
  videoUrl?: string;
  model3d?: {
    enabled: boolean;
    modelUrl?: string;
    presetType?: 'solitaire-ring' | 'pendant' | 'bangle' | 'necklace' | 'earring' | 'chain' | 'bracelet';
    isSampleAsset: boolean;
  };
  occasion: string[];
  tags: string[];
  isFeatured: boolean;
  isNewArrival: boolean;
  isBestseller: boolean;
  isDemoSample: boolean;
  status: 'draft' | 'published' | 'archived';
  ratingAvg: number;
  ratingCount: number;
  salesCount: number;
  seo: {
    metaTitle?: string;
    metaDescription?: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

const productSchema = new Schema<IProduct>(
  {
    sku: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 180 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    shortDescription: { type: String, required: true, maxlength: 360 },
    description: { type: String, required: true },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    subcategoryId: { type: Schema.Types.ObjectId, ref: 'Category', index: true },
    collectionIds: [{ type: Schema.Types.ObjectId, ref: 'Collection', index: true }],
    gender: { type: String, enum: ['women', 'men', 'unisex'], default: 'women', index: true },
    pricingMode: { type: String, enum: ['fixed', 'calculated'], default: 'calculated' },
    basePriceMinor: { type: Number, required: true, min: 0 },
    originalPriceMinor: { type: Number, min: 0 },
    discountPercent: { type: Number, default: 0, min: 0, max: 90 },
    metalType: {
      type: String,
      enum: ['Gold', 'Diamond', 'Platinum', 'Gold & Diamond'],
      default: 'Gold & Diamond',
      index: true,
    },
    metalPurity: {
      type: String,
      enum: ['14K', '18K', '22K', '24K', 'Platinum'],
      default: '18K',
      index: true,
    },
    metalColors: {
      type: [String],
      enum: ['Yellow Gold', 'Rose Gold', 'White Gold', 'Platinum'],
      default: ['Yellow Gold'],
    },
    netWeightGrams: { type: Number, required: true, min: 0 },
    grossWeightGrams: { type: Number, required: true, min: 0 },
    diamondWeightCarats: { type: Number, min: 0 },
    diamondClarity: { type: String, trim: true },
    diamondColor: { type: String, trim: true },
    diamondCut: { type: String, trim: true },
    makingChargeType: {
      type: String,
      enum: ['flat', 'percent', 'per_gram'],
      default: 'percent',
    },
    makingChargeValueMinor: { type: Number, default: 12, min: 0 },
    stoneChargeMinor: { type: Number, default: 0, min: 0 },
    taxRatePercent: { type: Number, default: 3, min: 0, max: 50 },
    certification: {
      isVerified: { type: Boolean, default: false },
      authority: { type: String, default: '' },
      hallmarkType: { type: String, default: '' },
      note: {
        type: String,
        default:
          'Demonstration product listing — official hallmark & gemological certificates are attached only upon verified business inventory onboarding.',
      },
    },
    careInstructions: {
      type: String,
      default:
        'Store individually in the VASTA velvet-lined case away from moisture, fragrances, and abrasive surfaces. Wipe gently with a soft lint-free cloth.',
    },
    images: [
      {
        url: { type: String, required: true },
        alt: { type: String, default: '' },
        isPrimary: { type: Boolean, default: false },
      },
    ],
    videoUrl: { type: String },
    model3d: {
      enabled: { type: Boolean, default: false },
      modelUrl: { type: String },
      presetType: {
        type: String,
        enum: ['solitaire-ring', 'pendant', 'bangle', 'necklace', 'earring', 'chain', 'bracelet'],
      },
      isSampleAsset: { type: Boolean, default: true },
    },
    occasion: [{ type: String, index: true }],
    tags: [{ type: String, index: true }],
    isFeatured: { type: Boolean, default: false, index: true },
    isNewArrival: { type: Boolean, default: false, index: true },
    isBestseller: { type: Boolean, default: false, index: true },
    isDemoSample: { type: Boolean, default: true },
    status: {
      type: String,
      enum: ['draft', 'published', 'archived'],
      default: 'published',
      index: true,
    },
    ratingAvg: { type: Number, default: 0, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0, min: 0 },
    salesCount: { type: Number, default: 0, min: 0 },
    seo: {
      metaTitle: { type: String },
      metaDescription: { type: String },
    },
  },
  { timestamps: true }
);

productSchema.index({
  name: 'text',
  shortDescription: 'text',
  description: 'text',
  sku: 'text',
  tags: 'text',
  metalType: 'text',
});
productSchema.index({ status: 1, basePriceMinor: 1 });
productSchema.index({ status: 1, createdAt: -1 });
productSchema.index({ status: 1, salesCount: -1 });

export const Product = mongoose.model<IProduct>('Product', productSchema);
