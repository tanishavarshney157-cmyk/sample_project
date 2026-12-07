import type { NextFunction, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { allowedOrigins } from '../config/env.js';
import { AppError } from '../utils/appError.js';

function stripDangerousOperators(input: unknown): unknown {
  if (input === null || input === undefined) return input;
  if (typeof input === 'string') {
    return input.replace(/<\s*script[^>]*>[\s\S]*?<\s*\/\s*script\s*>/gi, '');
  }
  if (Array.isArray(input)) {
    return input.map(stripDangerousOperators);
  }
  if (typeof input === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(input as Record<string, unknown>)) {
      if (key.startsWith('$') || key.includes('.')) {
        continue;
      }
      clean[key] = stripDangerousOperators(val);
    }
    return clean;
  }
  return input;
}

export function sanitizeInputs(req: Request, _res: Response, next: NextFunction): void {
  if (req.body && typeof req.body === 'object') {
    req.body = stripDangerousOperators(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    const sanitizedQuery = stripDangerousOperators(req.query) as Request['query'];
    req.query = sanitizedQuery;
  }
  if (req.params && typeof req.params === 'object') {
    req.params = stripDangerousOperators(req.params) as Request['params'];
  }
  next();
}

export function csrfOriginCheck(req: Request, _res: Response, next: NextFunction): void {
  const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);
  if (safeMethods.has(req.method)) {
    next();
    return;
  }

  // Only enforce origin check if cookies are present (browser request)
  const hasAuthCookie = Boolean(req.cookies?.vasta_access || req.cookies?.vasta_refresh);
  if (!hasAuthCookie) {
    next();
    return;
  }

  const origin = req.headers.origin;
  if (origin && !allowedOrigins.includes(origin)) {
    next(new AppError('Invalid request origin', 403, 'CSRF_ORIGIN_MISMATCH'));
    return;
  }
  next();
}

export const generalApiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 500,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    code: 'RATE_LIMITED',
    message: 'Too many requests. Please try again shortly.',
  },
});

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    code: 'AUTH_RATE_LIMITED',
    message: 'Too many authentication attempts. Please wait 15 minutes and try again.',
  },
});

export const otpRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 8,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    code: 'OTP_RATE_LIMITED',
    message: 'Too many OTP verification attempts. Please wait before retrying.',
  },
});
