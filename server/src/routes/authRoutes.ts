import { Router, type Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { isProduction } from '../config/env.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { authenticate } from '../middleware/auth.js';
import { authRateLimiter, otpRateLimiter } from '../middleware/security.js';
import { validateBody } from '../middleware/validate.js';
import { Session, User } from '../models/index.js';
import {
  authenticateGoogleToken,
  createSessionTokens,
  getAuthProviderCapabilities,
  hashToken,
  loginWithPassword,
  registerCustomer,
  requestPasswordReset,
  resetPasswordWithToken,
  rotateRefreshSession,
  sendDevPhoneOtp,
  verifyEmailToken,
  verifyPhoneLogin,
} from '../services/authService.js';
import { sendCreated, sendSuccess } from '../utils/apiResponse.js';
import { AppError } from '../utils/appError.js';

const router = Router();

function setAuthCookies(res: Response, accessToken: string, refreshToken: string) {
  const cookieBase = {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: isProduction,
    path: '/',
  };
  res.cookie('vasta_access', accessToken, { ...cookieBase, maxAge: 15 * 60 * 1000 });
  res.cookie('vasta_refresh', refreshToken, {
    ...cookieBase,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

function clearAuthCookies(res: Response) {
  res.clearCookie('vasta_access', { path: '/' });
  res.clearCookie('vasta_refresh', { path: '/' });
}

function sanitizeUser(user: {
  _id: unknown;
  name: string;
  email: string;
  phone?: string;
  phoneVerified: boolean;
  emailVerified: boolean;
  authProviders: string[];
  roleName: string;
  preferredCurrency: string;
  preferredCountry: string;
}) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    phone: user.phone,
    phoneVerified: user.phoneVerified,
    emailVerified: user.emailVerified,
    authProviders: user.authProviders,
    roleName: user.roleName,
    preferredCurrency: user.preferredCurrency,
    preferredCountry: user.preferredCountry,
  };
}

router.get('/capabilities', (_req, res) => {
  sendSuccess(res, getAuthProviderCapabilities());
});

const registerSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must include an uppercase letter')
    .regex(/[0-9]/, 'Password must include a number'),
  phone: z.string().min(7).max(20).optional().or(z.literal('')),
});

router.post(
  '/register',
  authRateLimiter,
  validateBody(registerSchema),
  asyncHandler(async (req, res) => {
    const { user, verificationToken } = await registerCustomer({
      name: req.body.name,
      email: req.body.email,
      password: req.body.password,
      phone: req.body.phone || undefined,
    });
    const tokens = await createSessionTokens(user, 'customer', {
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    });
    setAuthCookies(res, tokens.accessToken, tokens.refreshToken);
    const caps = getAuthProviderCapabilities();
    sendCreated(
      res,
      {
        user: sanitizeUser(user),
        accessToken: tokens.accessToken,
        ...(caps.devAuthMode ? { devVerificationToken: verificationToken } : {}),
      },
      'Account created. Please check your email to verify your address.'
    );
  })
);

router.post(
  '/verify-email',
  validateBody(z.object({ token: z.string().min(10) })),
  asyncHandler(async (req, res) => {
    const user = await verifyEmailToken(req.body.token);
    sendSuccess(res, { user: sanitizeUser(user) }, 'Email verified successfully');
  })
);

router.post(
  '/login',
  authRateLimiter,
  validateBody(z.object({ email: z.string().email(), password: z.string().min(1) })),
  asyncHandler(async (req, res) => {
    const { user, roleName } = await loginWithPassword(req.body);
    const tokens = await createSessionTokens(user, roleName, {
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    });
    setAuthCookies(res, tokens.accessToken, tokens.refreshToken);
    sendSuccess(
      res,
      {
        user: sanitizeUser(user),
        accessToken: tokens.accessToken,
      },
      'Signed in successfully'
    );
  })
);

router.post(
  '/google',
  authRateLimiter,
  validateBody(z.object({ idToken: z.string().min(10) })),
  asyncHandler(async (req, res) => {
    const user = await authenticateGoogleToken(req.body.idToken);
    const tokens = await createSessionTokens(user, user.roleName as 'customer', {
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    });
    setAuthCookies(res, tokens.accessToken, tokens.refreshToken);
    sendSuccess(
      res,
      { user: sanitizeUser(user), accessToken: tokens.accessToken },
      'Signed in with Google'
    );
  })
);

router.post(
  '/phone/send-otp',
  otpRateLimiter,
  validateBody(z.object({ phone: z.string().min(8).max(20) })),
  asyncHandler(async (req, res) => {
    const result = await sendDevPhoneOtp(req.body.phone);
    sendSuccess(res, result, result.mode === 'dev' ? 'Development OTP generated' : 'Proceed with Firebase OTP');
  })
);

router.post(
  '/phone/verify',
  otpRateLimiter,
  validateBody(
    z.object({
      firebaseIdToken: z.string().optional(),
      phone: z.string().optional(),
      otp: z.string().optional(),
      name: z.string().optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    const user = await verifyPhoneLogin(req.body);
    const tokens = await createSessionTokens(user, user.roleName as 'customer', {
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    });
    setAuthCookies(res, tokens.accessToken, tokens.refreshToken);
    sendSuccess(
      res,
      { user: sanitizeUser(user), accessToken: tokens.accessToken },
      'Phone verified and signed in'
    );
  })
);

router.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    const rawRefresh = req.cookies?.vasta_refresh || req.body?.refreshToken;
    if (!rawRefresh) {
      throw new AppError('Refresh token missing', 401, 'REFRESH_MISSING');
    }
    const rotated = await rotateRefreshSession(rawRefresh, {
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    });
    setAuthCookies(res, rotated.accessToken, rotated.refreshToken);
    sendSuccess(res, {
      user: sanitizeUser(rotated.user),
      accessToken: rotated.accessToken,
    });
  })
);

router.post(
  '/logout',
  asyncHandler(async (req, res) => {
    const rawRefresh = req.cookies?.vasta_refresh;
    if (rawRefresh) {
      await Session.updateOne(
        { refreshTokenHash: hashToken(rawRefresh) },
        { $set: { revokedAt: new Date() } }
      );
    }
    clearAuthCookies(res);
    sendSuccess(res, { loggedOut: true }, 'Signed out safely');
  })
);

router.post(
  '/forgot-password',
  authRateLimiter,
  validateBody(z.object({ email: z.string().email() })),
  asyncHandler(async (req, res) => {
    const result = await requestPasswordReset(req.body.email);
    sendSuccess(
      res,
      result,
      'If an account exists for that email, a password reset link has been dispatched.'
    );
  })
);

router.post(
  '/reset-password',
  authRateLimiter,
  validateBody(
    z.object({
      token: z.string().min(10),
      password: z.string().min(8).regex(/[A-Z]/).regex(/[0-9]/),
    })
  ),
  asyncHandler(async (req, res) => {
    await resetPasswordWithToken(req.body.token, req.body.password);
    sendSuccess(res, { reset: true }, 'Password updated successfully. Please sign in.');
  })
);

router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.user!.userId);
    if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    sendSuccess(res, {
      user: sanitizeUser(user),
      permissions: req.user!.permissions,
    });
  })
);

router.post(
  '/link-password',
  authenticate,
  validateBody(
    z.object({
      password: z.string().min(8).regex(/[A-Z]/).regex(/[0-9]/),
    })
  ),
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.user!.userId).select('+passwordHash');
    if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    user.passwordHash = await bcrypt.hash(req.body.password, 12);
    if (!user.authProviders.includes('password')) user.authProviders.push('password');
    await user.save();
    sendSuccess(res, { linked: true }, 'Password authentication linked to your account');
  })
);

export default router;
