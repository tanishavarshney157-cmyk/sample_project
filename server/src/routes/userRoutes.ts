import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { authenticate } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { validateBody } from '../middleware/validate.js';
import { Address, Product, Session, User } from '../models/index.js';
import { sendCreated, sendSuccess } from '../utils/apiResponse.js';
import { AppError } from '../utils/appError.js';

const router = Router();
router.use(authenticate);

router.get(
  '/profile',
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.user!.userId).lean();
    if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    sendSuccess(res, {
      id: String(user._id),
      name: user.name,
      email: user.email,
      phone: user.phone,
      phoneVerified: user.phoneVerified,
      emailVerified: user.emailVerified,
      authProviders: user.authProviders,
      preferredCurrency: user.preferredCurrency,
      preferredCountry: user.preferredCountry,
      createdAt: user.createdAt,
    });
  })
);

router.patch(
  '/profile',
  validateBody(
    z.object({
      name: z.string().min(2).max(120).optional(),
      phone: z.string().min(7).max(20).optional(),
      preferredCurrency: z.enum(['INR', 'USD', 'GBP', 'EUR', 'AED']).optional(),
      preferredCountry: z.string().length(2).optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    const user = await User.findByIdAndUpdate(
      req.user!.userId,
      { $set: req.body },
      { new: true }
    ).lean();
    if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    sendSuccess(res, {
      id: String(user._id),
      name: user.name,
      email: user.email,
      phone: user.phone,
      preferredCurrency: user.preferredCurrency,
      preferredCountry: user.preferredCountry,
    }, 'Profile updated');
  })
);

router.post(
  '/change-password',
  validateBody(
    z.object({
      currentPassword: z.string().min(1),
      newPassword: z.string().min(8).regex(/[A-Z]/).regex(/[0-9]/),
    })
  ),
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.user!.userId).select('+passwordHash');
    if (!user || !user.passwordHash) {
      throw new AppError('Password login is not enabled on this account', 400, 'NO_PASSWORD');
    }
    const ok = await bcrypt.compare(req.body.currentPassword, user.passwordHash);
    if (!ok) {
      throw new AppError('Current password is incorrect', 401, 'INVALID_PASSWORD');
    }
    user.passwordHash = await bcrypt.hash(req.body.newPassword, 12);
    await user.save();
    await Session.updateMany({ userId: user._id }, { $set: { revokedAt: new Date() } });
    sendSuccess(res, { updated: true }, 'Password changed successfully');
  })
);

// Addresses CRUD
router.get(
  '/addresses',
  asyncHandler(async (req, res) => {
    const addresses = await Address.find({ userId: req.user!.userId })
      .sort({ isDefault: -1, createdAt: -1 })
      .lean();
    sendSuccess(res, addresses);
  })
);

const addressSchema = z.object({
  label: z.string().min(1).max(40).default('Home'),
  recipientName: z.string().min(2).max(120),
  phone: z.string().min(7).max(30),
  line1: z.string().min(3).max(200),
  line2: z.string().max(200).optional(),
  city: z.string().min(2).max(80),
  state: z.string().min(2).max(80),
  postalCode: z.string().min(3).max(20),
  countryCode: z.string().length(2),
  countryName: z.string().min(2).max(80),
  isDefault: z.boolean().optional(),
});

router.post(
  '/addresses',
  validateBody(addressSchema),
  asyncHandler(async (req, res) => {
    if (req.body.isDefault) {
      await Address.updateMany({ userId: req.user!.userId }, { $set: { isDefault: false } });
    }
    const address = await Address.create({ ...req.body, userId: req.user!.userId });
    sendCreated(res, address, 'Address saved');
  })
);

router.patch(
  '/addresses/:id',
  validateBody(addressSchema.partial()),
  asyncHandler(async (req, res) => {
    if (req.body.isDefault) {
      await Address.updateMany({ userId: req.user!.userId }, { $set: { isDefault: false } });
    }
    const updated = await Address.findOneAndUpdate(
      { _id: req.params.id, userId: req.user!.userId },
      { $set: req.body },
      { new: true }
    );
    if (!updated) throw new AppError('Address not found', 404, 'ADDRESS_NOT_FOUND');
    sendSuccess(res, updated, 'Address updated');
  })
);

router.delete(
  '/addresses/:id',
  asyncHandler(async (req, res) => {
    const deleted = await Address.findOneAndDelete({
      _id: req.params.id,
      userId: req.user!.userId,
    });
    if (!deleted) throw new AppError('Address not found', 404, 'ADDRESS_NOT_FOUND');
    sendSuccess(res, { deleted: true }, 'Address removed');
  })
);

router.get(
  '/recently-viewed',
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.user!.userId).lean();
    if (!user || !user.recentlyViewed?.length) {
      sendSuccess(res, []);
      return;
    }
    const products = await Product.find({
      _id: { $in: user.recentlyViewed },
      status: 'published',
    })
      .select('name slug sku basePriceMinor originalPriceMinor discountPercent images metalPurity metalType')
      .lean();
    sendSuccess(res, products);
  })
);

export default router;
