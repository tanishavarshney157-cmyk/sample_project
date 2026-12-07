import mongoose, { Schema, type Document } from 'mongoose';

export interface IBanner extends Document {
  title: string;
  subtitle: string;
  eyebrow?: string;
  ctaText: string;
  ctaLink: string;
  imageUrl: string;
  mobileImageUrl?: string;
  placement: 'hero_secondary' | 'gold_showcase' | 'diamond_showcase' | 'bridal' | 'mens' | 'promo';
  displayOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const bannerSchema = new Schema<IBanner>(
  {
    title: { type: String, required: true, trim: true },
    subtitle: { type: String, default: '' },
    eyebrow: { type: String, default: '' },
    ctaText: { type: String, default: 'Explore' },
    ctaLink: { type: String, default: '/shop' },
    imageUrl: { type: String, required: true },
    mobileImageUrl: { type: String },
    placement: {
      type: String,
      enum: ['hero_secondary', 'gold_showcase', 'diamond_showcase', 'bridal', 'mens', 'promo'],
      default: 'promo',
      index: true,
    },
    displayOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

export const Banner = mongoose.model<IBanner>('Banner', bannerSchema);
