import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { Role, User, type RoleName } from '../models/index.js';
import { AppError } from '../utils/appError.js';

export interface AuthUserContext {
  userId: string;
  email: string;
  name: string;
  roleName: RoleName;
  permissions: string[];
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUserContext;
    }
  }
}

interface AccessTokenPayload {
  sub: string;
  email: string;
  roleName: RoleName;
  type: 'access';
}

function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  if (req.cookies?.vasta_access) {
    return req.cookies.vasta_access as string;
  }
  return null;
}

async function resolveUserContext(token: string): Promise<AuthUserContext> {
  const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenPayload;
  if (payload.type !== 'access' || !payload.sub) {
    throw new AppError('Invalid access token', 401, 'INVALID_TOKEN');
  }

  const user = await User.findById(payload.sub).lean();
  if (!user || user.status !== 'active') {
    throw new AppError('User account is inactive or not found', 401, 'ACCOUNT_INACTIVE');
  }

  const role = await Role.findById(user.roleId).lean();
  return {
    userId: String(user._id),
    email: user.email,
    name: user.name,
    roleName: (role?.name ?? user.roleName) as RoleName,
    permissions: role?.permissions ?? [],
  };
}

export async function authenticate(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const token = extractToken(req);
    if (!token) {
      throw new AppError('Authentication required', 401, 'AUTH_REQUIRED');
    }
    req.user = await resolveUserContext(token);
    next();
  } catch (error) {
    if (error instanceof AppError) {
      next(error);
    } else {
      next(new AppError('Invalid or expired session', 401, 'INVALID_TOKEN'));
    }
  }
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const token = extractToken(req);
    if (token) {
      req.user = await resolveUserContext(token);
    }
  } catch {
    // Ignore invalid optional tokens so guest browsing works smoothly
  }
  next();
}

export function requireRole(...allowedRoles: RoleName[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError('Authentication required', 401, 'AUTH_REQUIRED'));
      return;
    }
    if (req.user.roleName === 'super_admin' || allowedRoles.includes(req.user.roleName)) {
      next();
      return;
    }
    next(new AppError('Insufficient role permissions', 403, 'FORBIDDEN'));
  };
}

export function requirePermission(permission: string) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError('Authentication required', 401, 'AUTH_REQUIRED'));
      return;
    }
    if (
      req.user.roleName === 'super_admin' ||
      req.user.permissions.includes('*') ||
      req.user.permissions.includes(permission)
    ) {
      next();
      return;
    }
    next(new AppError(`Missing permission: ${permission}`, 403, 'FORBIDDEN'));
  };
}
