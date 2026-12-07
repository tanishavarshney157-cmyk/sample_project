import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IUser extends Document {
  name: string;
  email: string;
  passwordHash?: string;
  phone?: string;
  phoneVerified: boolean;
  emailVerified: boolean;
  emailVerificationTokenHash?: string;
  emailVerificationExpiresAt?: Date;
  passwordResetTokenHash?: string;
  passwordResetExpiresAt?: Date;
  googleId?: string;
  firebaseUid?: string;
  authProviders: ('password' | 'google' | 'phone')[];
  roleId: Types.ObjectId;
  roleName: string;
  status: 'active' | 'suspended' | 'deactivated';
  preferredCurrency: 'INR' | 'USD' | 'GBP' | 'EUR' | 'AED';
  preferredCountry: string;
  recentlyViewed: Types.ObjectId[];
  lastLoginAt?: Date;
  failedLoginAttempts: number;
  lockUntil?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, select: false },
    phone: { type: String, sparse: true, unique: true, trim: true },
    phoneVerified: { type: Boolean, default: false },
    emailVerified: { type: Boolean, default: false },
    emailVerificationTokenHash: { type: String, select: false },
    emailVerificationExpiresAt: { type: Date, select: false },
    passwordResetTokenHash: { type: String, select: false },
    passwordResetExpiresAt: { type: Date, select: false },
    googleId: { type: String, sparse: true, unique: true },
    firebaseUid: { type: String, sparse: true, unique: true },
    authProviders: {
      type: [String],
      enum: ['password', 'google', 'phone'],
      default: ['password'],
    },
    roleId: { type: Schema.Types.ObjectId, ref: 'Role', required: true },
    roleName: { type: String, required: true, default: 'customer', index: true },
    status: {
      type: String,
      enum: ['active', 'suspended', 'deactivated'],
      default: 'active',
      index: true,
    },
    preferredCurrency: {
      type: String,
      enum: ['INR', 'USD', 'GBP', 'EUR', 'AED'],
      default: 'INR',
    },
    preferredCountry: { type: String, default: 'IN' },
    recentlyViewed: [{ type: Schema.Types.ObjectId, ref: 'Product' }],
    lastLoginAt: { type: Date },
    failedLoginAttempts: { type: Number, default: 0 },
    lockUntil: { type: Date },
  },
  { timestamps: true }
);

userSchema.index({ createdAt: -1 });

export const User = mongoose.model<IUser>('User', userSchema);
