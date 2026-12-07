import mongoose, { Schema, type Document } from 'mongoose';

export interface IHomepageSection extends Document {
  key: string;
  title: string;
  subtitle?: string;
  displayOrder: number;
  isVisible: boolean;
  config: Record<string, unknown>;
  updatedAt: Date;
  createdAt: Date;
}

const homepageSectionSchema = new Schema<IHomepageSection>(
  {
    key: { type: String, required: true, unique: true, trim: true },
    title: { type: String, required: true, trim: true },
    subtitle: { type: String, default: '' },
    displayOrder: { type: Number, required: true, default: 0 },
    isVisible: { type: Boolean, default: true },
    config: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

homepageSectionSchema.index({ displayOrder: 1 });

export const HomepageSection = mongoose.model<IHomepageSection>(
  'HomepageSection',
  homepageSectionSchema
);
