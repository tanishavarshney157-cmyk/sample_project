import mongoose, { Schema, type Document } from 'mongoose';

export interface IShippingZone extends Document {
  name: string;
  code: string;
  countries: string[];
  countryNames: string[];
  postalCodePrefixes: string[];
  excludedPostalCodes: string[];
  isCodAllowed: boolean;
  codMinOrderMinor: number;
  codMaxOrderMinor: number;
  codFeeMinor: number;
  estimatedMinDays: number;
  estimatedMaxDays: number;
  isInternational: boolean;
  courierOptions: string[];
  notes?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const shippingZoneSchema = new Schema<IShippingZone>(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    countries: [{ type: String, uppercase: true, trim: true }],
    countryNames: [{ type: String, trim: true }],
    postalCodePrefixes: [{ type: String, trim: true }],
    excludedPostalCodes: [{ type: String, trim: true }],
    isCodAllowed: { type: Boolean, default: false },
    codMinOrderMinor: { type: Number, default: 0, min: 0 },
    codMaxOrderMinor: { type: Number, default: 50000000, min: 0 },
    codFeeMinor: { type: Number, default: 0, min: 0 },
    estimatedMinDays: { type: Number, default: 3, min: 1 },
    estimatedMaxDays: { type: Number, default: 7, min: 1 },
    isInternational: { type: Boolean, default: false },
    courierOptions: [{ type: String }],
    notes: { type: String },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

shippingZoneSchema.index({ countries: 1, isActive: 1 });

export const ShippingZone = mongoose.model<IShippingZone>('ShippingZone', shippingZoneSchema);
