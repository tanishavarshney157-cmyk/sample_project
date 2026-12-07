import mongoose, { Schema, type Document } from 'mongoose';

export interface ICollection extends Document {
  name: string;
  slug: string;
  subtitle: string;
  story: string;
  heroImage: string;
  accentTag?: string;
  displayOrder: number;
  isFeatured: boolean;
  isActive: boolean;
  seo: {
    metaTitle?: string;
    metaDescription?: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

const collectionSchema = new Schema<ICollection>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    subtitle: { type: String, default: '' },
    story: { type: String, default: '' },
    heroImage: { type: String, default: '' },
    accentTag: { type: String, default: '' },
    displayOrder: { type: Number, default: 0 },
    isFeatured: { type: Boolean, default: false, index: true },
    isActive: { type: Boolean, default: true, index: true },
    seo: {
      metaTitle: { type: String },
      metaDescription: { type: String },
    },
  },
  { timestamps: true }
);

export const Collection = mongoose.model<ICollection>('Collection', collectionSchema);
