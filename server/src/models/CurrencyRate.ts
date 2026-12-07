import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface ICurrencyRate extends Document {
  code: 'INR' | 'USD' | 'GBP' | 'EUR' | 'AED';
  symbol: string;
  name: string;
  rateFromInr: number;
  decimalPlaces: number;
  isSettlementSupported: boolean;
  disclaimer: string;
  isActive: boolean;
  updatedBy?: Types.ObjectId;
  updatedAt: Date;
  createdAt: Date;
}

const currencyRateSchema = new Schema<ICurrencyRate>(
  {
    code: {
      type: String,
      enum: ['INR', 'USD', 'GBP', 'EUR', 'AED'],
      required: true,
      unique: true,
    },
    symbol: { type: String, required: true },
    name: { type: String, required: true },
    rateFromInr: { type: Number, required: true, min: 0.0001 },
    decimalPlaces: { type: Number, default: 2 },
    isSettlementSupported: { type: Boolean, default: false },
    disclaimer: {
      type: String,
      default:
        'Indicative display conversion from INR base pricing. Final COD settlement is calculated in INR unless regional settlement is explicitly confirmed.',
    },
    isActive: { type: Boolean, default: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export const CurrencyRate = mongoose.model<ICurrencyRate>('CurrencyRate', currencyRateSchema);
