import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IShippingRate extends Document {
  zoneId: Types.ObjectId;
  name: string;
  minOrderMinor: number;
  maxOrderMinor: number;
  rateMinor: number;
  freeShippingThresholdMinor?: number;
  courierPartner: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const shippingRateSchema = new Schema<IShippingRate>(
  {
    zoneId: { type: Schema.Types.ObjectId, ref: 'ShippingZone', required: true, index: true },
    name: { type: String, required: true, trim: true },
    minOrderMinor: { type: Number, default: 0, min: 0 },
    maxOrderMinor: { type: Number, default: 9999999999, min: 0 },
    rateMinor: { type: Number, required: true, min: 0 },
    freeShippingThresholdMinor: { type: Number, min: 0 },
    courierPartner: { type: String, default: 'VASTA Insured Courier' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const ShippingRate = mongoose.model<IShippingRate>('ShippingRate', shippingRateSchema);
