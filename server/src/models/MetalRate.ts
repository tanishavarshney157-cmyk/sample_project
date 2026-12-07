import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IMetalRate extends Document {
  metalType: 'Gold' | 'Platinum';
  purity: '14K' | '18K' | '22K' | '24K' | 'Platinum';
  ratePerGramMinor: number;
  currencyCode: 'INR';
  effectiveDate: Date;
  sourceNote: string;
  isDemoRate: boolean;
  isActive: boolean;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const metalRateSchema = new Schema<IMetalRate>(
  {
    metalType: { type: String, enum: ['Gold', 'Platinum'], default: 'Gold' },
    purity: {
      type: String,
      enum: ['14K', '18K', '22K', '24K', 'Platinum'],
      required: true,
      index: true,
    },
    ratePerGramMinor: { type: Number, required: true, min: 0 },
    currencyCode: { type: String, enum: ['INR'], default: 'INR' },
    effectiveDate: { type: Date, required: true, index: true },
    sourceNote: { type: String, default: 'Sample demonstration rate — update daily before launch.' },
    isDemoRate: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true, index: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

metalRateSchema.index({ purity: 1, isActive: 1, effectiveDate: -1 });

export const MetalRate = mongoose.model<IMetalRate>('MetalRate', metalRateSchema);
