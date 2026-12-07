import mongoose, { Schema, type Document } from 'mongoose';

export type RoleName =
  | 'customer'
  | 'super_admin'
  | 'product_manager'
  | 'order_manager'
  | 'customer_support';

export interface IRole extends Document {
  name: RoleName;
  displayName: string;
  permissions: string[];
  description: string;
  createdAt: Date;
  updatedAt: Date;
}

const roleSchema = new Schema<IRole>(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      enum: ['customer', 'super_admin', 'product_manager', 'order_manager', 'customer_support'],
    },
    displayName: { type: String, required: true },
    permissions: [{ type: String, required: true }],
    description: { type: String, default: '' },
  },
  { timestamps: true }
);

export const Role = mongoose.model<IRole>('Role', roleSchema);
