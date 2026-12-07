import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IOrderStatusHistory extends Document {
  orderId: Types.ObjectId;
  status: string;
  paymentStatus?: string;
  note: string;
  location?: string;
  updatedBy?: Types.ObjectId;
  updatedByName?: string;
  createdAt: Date;
}

const orderStatusHistorySchema = new Schema<IOrderStatusHistory>(
  {
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    status: { type: String, required: true },
    paymentStatus: { type: String },
    note: { type: String, default: '' },
    location: { type: String },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedByName: { type: String },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

orderStatusHistorySchema.index({ orderId: 1, createdAt: 1 });

export const OrderStatusHistory = mongoose.model<IOrderStatusHistory>(
  'OrderStatusHistory',
  orderStatusHistorySchema
);
