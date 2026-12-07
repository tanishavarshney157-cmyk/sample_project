import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IInventoryLog extends Document {
  productId: Types.ObjectId;
  variantId: Types.ObjectId;
  change: number;
  previousQty: number;
  newQty: number;
  reason:
    | 'initial_stock'
    | 'order_placed'
    | 'order_cancelled'
    | 'order_returned'
    | 'manual_adjustment'
    | 'restock'
    | 'damage_writeoff';
  note?: string;
  referenceType?: string;
  referenceId?: string;
  performedBy?: Types.ObjectId;
  createdAt: Date;
}

const inventoryLogSchema = new Schema<IInventoryLog>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    variantId: { type: Schema.Types.ObjectId, ref: 'ProductVariant', required: true, index: true },
    change: { type: Number, required: true },
    previousQty: { type: Number, required: true, min: 0 },
    newQty: { type: Number, required: true, min: 0 },
    reason: {
      type: String,
      required: true,
      enum: [
        'initial_stock',
        'order_placed',
        'order_cancelled',
        'order_returned',
        'manual_adjustment',
        'restock',
        'damage_writeoff',
      ],
    },
    note: { type: String },
    referenceType: { type: String },
    referenceId: { type: String },
    performedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

inventoryLogSchema.index({ createdAt: -1 });

export const InventoryLog = mongoose.model<IInventoryLog>('InventoryLog', inventoryLogSchema);
