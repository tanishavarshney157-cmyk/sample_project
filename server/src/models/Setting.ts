import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface ISetting extends Document {
  key: string;
  group: 'brand' | 'announcements' | 'policies' | 'commerce' | 'seo' | 'maintenance';
  value: Record<string, unknown>;
  isDraftPolicy?: boolean;
  updatedBy?: Types.ObjectId;
  updatedAt: Date;
  createdAt: Date;
}

const settingSchema = new Schema<ISetting>(
  {
    key: { type: String, required: true, unique: true, trim: true },
    group: {
      type: String,
      enum: ['brand', 'announcements', 'policies', 'commerce', 'seo', 'maintenance'],
      default: 'brand',
      index: true,
    },
    value: { type: Schema.Types.Mixed, required: true },
    isDraftPolicy: { type: Boolean, default: false },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export const Setting = mongoose.model<ISetting>('Setting', settingSchema);
