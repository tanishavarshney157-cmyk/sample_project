import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IEnquiry extends Document {
  enquiryNumber: string;
  type: 'general' | 'product' | 'international' | 'custom_jewellery';
  name: string;
  email: string;
  phone?: string;
  countryCode?: string;
  productId?: Types.ObjectId;
  subject: string;
  message: string;
  status: 'new' | 'in_progress' | 'resolved';
  adminNotes?: string;
  assignedTo?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const enquirySchema = new Schema<IEnquiry>(
  {
    enquiryNumber: { type: String, required: true, unique: true },
    type: {
      type: String,
      enum: ['general', 'product', 'international', 'custom_jewellery'],
      default: 'general',
      index: true,
    },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, trim: true },
    countryCode: { type: String, uppercase: true },
    productId: { type: Schema.Types.ObjectId, ref: 'Product' },
    subject: { type: String, required: true, trim: true },
    message: { type: String, required: true },
    status: {
      type: String,
      enum: ['new', 'in_progress', 'resolved'],
      default: 'new',
      index: true,
    },
    adminNotes: { type: String },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export const Enquiry = mongoose.model<IEnquiry>('Enquiry', enquirySchema);
