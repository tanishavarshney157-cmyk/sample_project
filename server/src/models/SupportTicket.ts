import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface ISupportTicket extends Document {
  ticketNumber: string;
  userId: Types.ObjectId;
  orderId?: Types.ObjectId;
  subject: string;
  category: 'order' | 'delivery' | 'product' | 'account' | 'other';
  priority: 'low' | 'medium' | 'high';
  status: 'open' | 'in_progress' | 'waiting_customer' | 'resolved' | 'closed';
  messages: {
    senderRole: 'customer' | 'support';
    senderId: Types.ObjectId;
    senderName: string;
    body: string;
    createdAt: Date;
  }[];
  createdAt: Date;
  updatedAt: Date;
}

const supportTicketSchema = new Schema<ISupportTicket>(
  {
    ticketNumber: { type: String, required: true, unique: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    orderId: { type: Schema.Types.ObjectId, ref: 'Order' },
    subject: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['order', 'delivery', 'product', 'account', 'other'],
      default: 'order',
    },
    priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
    status: {
      type: String,
      enum: ['open', 'in_progress', 'waiting_customer', 'resolved', 'closed'],
      default: 'open',
      index: true,
    },
    messages: [
      {
        senderRole: { type: String, enum: ['customer', 'support'], required: true },
        senderId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        senderName: { type: String, required: true },
        body: { type: String, required: true },
        createdAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

export const SupportTicket = mongoose.model<ISupportTicket>('SupportTicket', supportTicketSchema);
