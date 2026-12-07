import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface INotification extends Document {
  userId?: Types.ObjectId;
  recipientEmail?: string;
  channel: 'email' | 'in_app';
  eventType: string;
  subject: string;
  bodyPreview: string;
  deliveryStatus: 'logged_dev' | 'sent' | 'failed';
  providerMessageId?: string;
  metadata?: Record<string, unknown>;
  isRead: boolean;
  createdAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    recipientEmail: { type: String, lowercase: true },
    channel: { type: String, enum: ['email', 'in_app'], default: 'email' },
    eventType: { type: String, required: true, index: true },
    subject: { type: String, required: true },
    bodyPreview: { type: String, required: true },
    deliveryStatus: {
      type: String,
      enum: ['logged_dev', 'sent', 'failed'],
      default: 'logged_dev',
    },
    providerMessageId: { type: String },
    metadata: { type: Schema.Types.Mixed },
    isRead: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

notificationSchema.index({ createdAt: -1 });

export const Notification = mongoose.model<INotification>('Notification', notificationSchema);
