import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import admin from 'firebase-admin';
import { effectiveClientUrl, env, isDevAuthEnabled, isProduction } from '../config/env.js';
import { Role, Session, User, type IUser, type RoleName } from '../models/index.js';
import { AppError } from '../utils/appError.js';
import { sendTransactionalEmail } from './emailService.js';

const googleClient = env.GOOGLE_CLIENT_ID ? new OAuth2Client(env.GOOGLE_CLIENT_ID) : null;

let firebaseInitialized = false;
if (env.FIREBASE_PROJECT_ID && env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY) {
  try {
    if (!admin.apps.length) {
      admin.initializeApp({
        credential: admin.credential.cert({
          projectId: env.FIREBASE_PROJECT_ID,
          clientEmail: env.FIREBASE_CLIENT_EMAIL,
          privateKey: env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
        }),
      });
    }
    firebaseInitialized = true;
  } catch {
    firebaseInitialized = false;
  }
}

// Ephemeral in-memory store for development-only OTP challenge when Firebase credentials are not configured
const devOtpStore = new Map<
  string,
  { otpHash: string; expiresAt: number; attempts: number }
>();

export function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

export function generateRandomToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('hex');
}

export function signAccessToken(user: IUser, roleName: RoleName): string {
  return jwt.sign(
    {
      sub: String(user._id),
      email: user.email,
      roleName,
      type: 'access',
    },
    env.JWT_ACCESS_SECRET,
    { expiresIn: env.ACCESS_TOKEN_TTL as jwt.SignOptions['expiresIn'] }
  );
}

export async function createSessionTokens(
  user: IUser,
  roleName: RoleName,
  meta?: { userAgent?: string; ipAddress?: string; familyId?: string }
): Promise<{ accessToken: string; refreshToken: string; expiresAt: Date }> {
  const accessToken = signAccessToken(user, roleName);
  const refreshToken = generateRandomToken(48);
  const refreshTokenHash = hashToken(refreshToken);
  const expiresAt = new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
  const familyId = meta?.familyId ?? generateRandomToken(16);

  await Session.create({
    userId: user._id,
    refreshTokenHash,
    familyId,
    userAgent: meta?.userAgent,
    ipAddress: meta?.ipAddress,
    expiresAt,
  });

  return { accessToken, refreshToken, expiresAt };
}

export async function ensureDefaultRoles(): Promise<void> {
  const definitions: {
    name: RoleName;
    displayName: string;
    permissions: string[];
    description: string;
  }[] = [
    {
      name: 'customer',
      displayName: 'Customer',
      permissions: ['customer:self'],
      description: 'Standard B2C storefront customer',
    },
    {
      name: 'super_admin',
      displayName: 'Super Admin',
      permissions: ['*'],
      description: 'Full administrative access across all modules and settings',
    },
    {
      name: 'product_manager',
      displayName: 'Product Manager',
      permissions: [
        'products:read',
        'products:write',
        'inventory:read',
        'inventory:write',
        'categories:write',
        'collections:write',
        'metal_rates:write',
      ],
      description: 'Manages catalogue, variants, inventory, categories, and metal rates',
    },
    {
      name: 'order_manager',
      displayName: 'Order Manager',
      permissions: [
        'orders:read',
        'orders:write',
        'shipping:write',
        'returns:write',
        'inventory:read',
      ],
      description: 'Manages COD verification, fulfilment, courier tracking, and returns',
    },
    {
      name: 'customer_support',
      displayName: 'Customer Support',
      permissions: [
        'orders:read',
        'customers:read',
        'support:write',
        'enquiries:write',
        'reviews:moderate',
      ],
      description: 'Handles support tickets, enquiries, and review moderation',
    },
  ];

  for (const def of definitions) {
    await Role.updateOne({ name: def.name }, { $setOnInsert: def }, { upsert: true });
  }
}

export async function registerCustomer(input: {
  name: string;
  email: string;
  password: string;
  phone?: string;
}): Promise<{ user: IUser; verificationToken: string }> {
  await ensureDefaultRoles();
  const normalizedEmail = input.email.toLowerCase().trim();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');
  }

  if (input.phone) {
    const phoneExists = await User.findOne({ phone: input.phone.trim() });
    if (phoneExists) {
      throw new AppError('An account with this phone number already exists', 409, 'PHONE_EXISTS');
    }
  }

  const customerRole = await Role.findOne({ name: 'customer' });
  if (!customerRole) {
    throw new AppError('Customer role not initialized', 500, 'ROLE_MISSING');
  }

  const passwordHash = await bcrypt.hash(input.password, 12);
  const rawVerificationToken = generateRandomToken(24);
  const emailVerificationTokenHash = hashToken(rawVerificationToken);

  const user = await User.create({
    name: input.name.trim(),
    email: normalizedEmail,
    passwordHash,
    phone: input.phone?.trim() || undefined,
    authProviders: ['password'],
    roleId: customerRole._id,
    roleName: 'customer',
    emailVerified: false,
    emailVerificationTokenHash,
    emailVerificationExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
  });

  const verifyUrl = `${effectiveClientUrl}/verify-email?token=${rawVerificationToken}`;
  await sendTransactionalEmail({
    userId: String(user._id),
    to: user.email,
    eventType: 'registration_verification',
    subject: 'Welcome to VASTA — Verify Your Email',
    html: `<p>Dear ${user.name},</p><p>Welcome to VASTA. Please verify your email address by visiting <a href="${verifyUrl}">${verifyUrl}</a>.</p>`,
    textPreview: `Verify your VASTA account: ${verifyUrl}`,
  });

  return { user, verificationToken: rawVerificationToken };
}

export async function loginWithPassword(input: {
  email: string;
  password: string;
}): Promise<{ user: IUser; roleName: RoleName }> {
  const user = await User.findOne({ email: input.email.toLowerCase().trim() }).select(
    '+passwordHash'
  );
  if (!user || !user.passwordHash) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  if (user.status !== 'active') {
    throw new AppError('Your account is currently suspended or deactivated', 403, 'ACCOUNT_INACTIVE');
  }

  if (user.lockUntil && user.lockUntil.getTime() > Date.now()) {
    throw new AppError(
      'Account temporarily locked due to multiple failed attempts. Try again later.',
      423,
      'ACCOUNT_LOCKED'
    );
  }

  const matches = await bcrypt.compare(input.password, user.passwordHash);
  if (!matches) {
    const attempts = (user.failedLoginAttempts || 0) + 1;
    const update: Record<string, unknown> = { failedLoginAttempts: attempts };
    if (attempts >= 5) {
      update.lockUntil = new Date(Date.now() + 15 * 60 * 1000);
    }
    await User.updateOne({ _id: user._id }, { $set: update });
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  await User.updateOne(
    { _id: user._id },
    {
      $set: { failedLoginAttempts: 0, lastLoginAt: new Date() },
      $unset: { lockUntil: '' },
    }
  );

  return { user, roleName: user.roleName as RoleName };
}

export async function rotateRefreshSession(
  rawRefreshToken: string,
  meta?: { userAgent?: string; ipAddress?: string }
): Promise<{
  user: IUser;
  roleName: RoleName;
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
}> {
  const tokenHash = hashToken(rawRefreshToken);
  const existing = await Session.findOne({ refreshTokenHash: tokenHash });
  if (!existing) {
    throw new AppError('Invalid refresh session', 401, 'INVALID_REFRESH');
  }

  // Reuse detection: if token was already revoked, invalidate entire family
  if (existing.revokedAt) {
    await Session.updateMany(
      { familyId: existing.familyId, revokedAt: { $exists: false } },
      { $set: { revokedAt: new Date() } }
    );
    throw new AppError('Session reuse detected; please sign in again', 401, 'TOKEN_REUSE');
  }

  if (existing.expiresAt.getTime() < Date.now()) {
    throw new AppError('Refresh session expired', 401, 'SESSION_EXPIRED');
  }

  const user = await User.findById(existing.userId);
  if (!user || user.status !== 'active') {
    throw new AppError('User account inactive', 401, 'ACCOUNT_INACTIVE');
  }

  const nextTokens = await createSessionTokens(user, user.roleName as RoleName, {
    userAgent: meta?.userAgent,
    ipAddress: meta?.ipAddress,
    familyId: existing.familyId,
  });

  existing.revokedAt = new Date();
  existing.replacedByTokenHash = hashToken(nextTokens.refreshToken);
  await existing.save();

  return {
    user,
    roleName: user.roleName as RoleName,
    ...nextTokens,
  };
}

export async function authenticateGoogleToken(idToken: string): Promise<IUser> {
  await ensureDefaultRoles();
  if (!googleClient || !env.GOOGLE_CLIENT_ID) {
    throw new AppError(
      'Google Sign-In is not configured on this server. Set GOOGLE_CLIENT_ID to enable it.',
      503,
      'GOOGLE_NOT_CONFIGURED'
    );
  }

  const ticket = await googleClient.verifyIdToken({
    idToken,
    audience: env.GOOGLE_CLIENT_ID,
  });
  const payload = ticket.getPayload();
  if (!payload || !payload.email) {
    throw new AppError('Invalid Google credential payload', 401, 'INVALID_GOOGLE_TOKEN');
  }

  const email = payload.email.toLowerCase();
  let user = await User.findOne({ $or: [{ googleId: payload.sub }, { email }] });
  if (!user) {
    const customerRole = await Role.findOne({ name: 'customer' });
    if (!customerRole) throw new AppError('Customer role missing', 500, 'ROLE_MISSING');
    user = await User.create({
      name: payload.name || email.split('@')[0],
      email,
      googleId: payload.sub,
      emailVerified: Boolean(payload.email_verified),
      authProviders: ['google'],
      roleId: customerRole._id,
      roleName: 'customer',
      lastLoginAt: new Date(),
    });
  } else {
    if (!user.googleId) user.googleId = payload.sub;
    if (!user.authProviders.includes('google')) user.authProviders.push('google');
    if (payload.email_verified) user.emailVerified = true;
    user.lastLoginAt = new Date();
    await user.save();
  }

  return user;
}

export async function sendDevPhoneOtp(phone: string): Promise<{ mode: 'dev' | 'firebase'; devOtpPreview?: string }> {
  if (firebaseInitialized) {
    return { mode: 'firebase' };
  }
  if (!isDevAuthEnabled || isProduction) {
    throw new AppError(
      'Mobile OTP provider (Firebase Phone Auth) is not configured.',
      503,
      'OTP_PROVIDER_NOT_CONFIGURED'
    );
  }
  const cleanPhone = phone.trim();
  const code = String(Math.floor(100000 + Math.random() * 900000));
  devOtpStore.set(cleanPhone, {
    otpHash: hashToken(code),
    expiresAt: Date.now() + 5 * 60 * 1000,
    attempts: 0,
  });
  return { mode: 'dev', devOtpPreview: code };
}

export async function verifyPhoneLogin(input: {
  firebaseIdToken?: string;
  phone?: string;
  otp?: string;
  name?: string;
}): Promise<IUser> {
  await ensureDefaultRoles();
  let verifiedPhone: string | undefined;
  let firebaseUid: string | undefined;

  if (input.firebaseIdToken && firebaseInitialized) {
    const decoded = await admin.auth().verifyIdToken(input.firebaseIdToken);
    if (!decoded.phone_number) {
      throw new AppError('Firebase token does not contain a verified phone number', 401, 'INVALID_PHONE_TOKEN');
    }
    verifiedPhone = decoded.phone_number;
    firebaseUid = decoded.uid;
  } else if (isDevAuthEnabled && !isProduction && input.phone && input.otp) {
    const cleanPhone = input.phone.trim();
    const record = devOtpStore.get(cleanPhone);
    if (!record || record.expiresAt < Date.now()) {
      throw new AppError('OTP expired or not requested', 400, 'OTP_EXPIRED');
    }
    if (record.attempts >= 5) {
      devOtpStore.delete(cleanPhone);
      throw new AppError('Maximum OTP attempts exceeded', 429, 'OTP_LOCKED');
    }
    record.attempts += 1;
    if (hashToken(input.otp.trim()) !== record.otpHash) {
      throw new AppError('Incorrect OTP code', 401, 'INVALID_OTP');
    }
    devOtpStore.delete(cleanPhone);
    verifiedPhone = cleanPhone;
  } else {
    throw new AppError(
      'Phone OTP authentication requires Firebase Phone Auth credentials in production.',
      503,
      'OTP_PROVIDER_NOT_CONFIGURED'
    );
  }

  let user = await User.findOne({ phone: verifiedPhone });
  if (!user) {
    const customerRole = await Role.findOne({ name: 'customer' });
    if (!customerRole) throw new AppError('Customer role missing', 500, 'ROLE_MISSING');
    const safeEmail = `phone_${verifiedPhone.replace(/[^0-9]/g, '')}@phone.vasta.local`;
    user = await User.create({
      name: input.name?.trim() || 'VASTA Guest',
      email: safeEmail,
      phone: verifiedPhone,
      phoneVerified: true,
      firebaseUid,
      authProviders: ['phone'],
      roleId: customerRole._id,
      roleName: 'customer',
      lastLoginAt: new Date(),
    });
  } else {
    user.phoneVerified = true;
    if (firebaseUid && !user.firebaseUid) user.firebaseUid = firebaseUid;
    if (!user.authProviders.includes('phone')) user.authProviders.push('phone');
    user.lastLoginAt = new Date();
    await user.save();
  }

  return user;
}

export async function verifyEmailToken(rawToken: string): Promise<IUser> {
  const tokenHash = hashToken(rawToken);
  const user = await User.findOne({
    emailVerificationTokenHash: tokenHash,
    emailVerificationExpiresAt: { $gt: new Date() },
  }).select('+emailVerificationTokenHash +emailVerificationExpiresAt');

  if (!user) {
    throw new AppError('Email verification link is invalid or expired', 400, 'INVALID_VERIFICATION_TOKEN');
  }

  user.emailVerified = true;
  user.emailVerificationTokenHash = undefined;
  user.emailVerificationExpiresAt = undefined;
  await user.save();
  return user;
}

export async function requestPasswordReset(email: string): Promise<{ resetToken?: string }> {
  const user = await User.findOne({ email: email.toLowerCase().trim() });
  if (!user) {
    // Do not leak email existence
    return {};
  }

  const rawReset = generateRandomToken(32);
  user.passwordResetTokenHash = hashToken(rawReset);
  user.passwordResetExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
  await user.save();

  const resetUrl = `${effectiveClientUrl}/reset-password?token=${rawReset}`;
  await sendTransactionalEmail({
    userId: String(user._id),
    to: user.email,
    eventType: 'password_reset',
    subject: 'VASTA — Password Reset Request',
    html: `<p>Dear ${user.name},</p><p>Reset your password using the link below (valid for 15 minutes): <a href="${resetUrl}">${resetUrl}</a></p>`,
    textPreview: `Reset your VASTA password: ${resetUrl}`,
  });

  return isDevAuthEnabled ? { resetToken: rawReset } : {};
}

export async function resetPasswordWithToken(rawToken: string, newPassword: string): Promise<void> {
  const tokenHash = hashToken(rawToken);
  const user = await User.findOne({
    passwordResetTokenHash: tokenHash,
    passwordResetExpiresAt: { $gt: new Date() },
  }).select('+passwordResetTokenHash +passwordResetExpiresAt');

  if (!user) {
    throw new AppError('Password reset token is invalid or expired', 400, 'INVALID_RESET_TOKEN');
  }

  user.passwordHash = await bcrypt.hash(newPassword, 12);
  if (!user.authProviders.includes('password')) user.authProviders.push('password');
  user.passwordResetTokenHash = undefined;
  user.passwordResetExpiresAt = undefined;
  user.failedLoginAttempts = 0;
  user.lockUntil = undefined;
  await user.save();

  await Session.updateMany(
    { userId: user._id, revokedAt: { $exists: false } },
    { $set: { revokedAt: new Date() } }
  );
}

export function getAuthProviderCapabilities() {
  return {
    password: true,
    googleConfigured: Boolean(env.GOOGLE_CLIENT_ID),
    firebaseOtpConfigured: firebaseInitialized,
    devAuthMode: isDevAuthEnabled,
  };
}
