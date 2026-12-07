import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IReturnRequest extends Document {
  requestNumber: string;
  orderId: Types.ObjectId;
  userId: Types.ObjectId;
  type: 'cancellation' | 'return' | 'exchange';
  reason: string;
  details: string;
  status: 'requested' | 'approved' | 'rejected' | 'completed';
  adminResponse?: string;
  reviewedBy?: Types.ObjectId;
  reviewedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const returnRequestSchema = new Schema<IReturnRequest>(
  {
    requestNumber: { type: String, required: true, unique: true },
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: {
      type: String,
      enum: ['cancellation', 'return', 'exchange'],
      required: true,
    },
    reason: { type: String, required: true, trim: true },
    details: { type: String, default: '' },
    status: {
      type: String,
      enum: ['requested', 'approved', 'rejected', 'completed'],
      default: 'requested',
      index: true,
    },
    adminResponse: { type: String },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date },
  },
  { timestamps: true }
);

export const ReturnRequest = mongoose.model<IReturnRequest>('ReturnRequest', returnRequestSchema);
