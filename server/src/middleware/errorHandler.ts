import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/appError.js';
import { logger } from '../utils/logger.js';
import { isProduction } from '../config/env.js';

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>
): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, 'NOT_FOUND'));
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  let statusCode = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'An unexpected error occurred';
  let details: unknown;

  if (err instanceof AppError) {
    statusCode = err.statusCode;
    code = err.code;
    message = err.message;
    details = err.details;
  } else if (err instanceof ZodError) {
    statusCode = 422;
    code = 'VALIDATION_ERROR';
    message = 'Invalid request data';
    details = err.flatten().fieldErrors;
  } else if (err && typeof err === 'object' && 'name' in err) {
    const e = err as { name: string; code?: number; message?: string; keyValue?: unknown };
    if (e.name === 'ValidationError') {
      statusCode = 422;
      code = 'MONGOOSE_VALIDATION_ERROR';
      message = e.message || 'Database validation failed';
    } else if (e.name === 'CastError') {
      statusCode = 400;
      code = 'INVALID_IDENTIFIER';
      message = 'Invalid resource identifier';
    } else if (e.code === 11000) {
      statusCode = 409;
      code = 'DUPLICATE_RESOURCE';
      message = 'A record with this unique value already exists';
      details = e.keyValue;
    } else if (e.name === 'JsonWebTokenError' || e.name === 'TokenExpiredError') {
      statusCode = 401;
      code = 'INVALID_TOKEN';
      message = 'Authentication token is invalid or expired';
    }
  }

  if (statusCode >= 500) {
    logger.error('Unhandled server error', {
      path: req.originalUrl,
      method: req.method,
      error: err instanceof Error ? err.message : String(err),
      stack: !isProduction && err instanceof Error ? err.stack : undefined,
    });
  }

  res.status(statusCode).json({
    success: false,
    code,
    message,
    ...(details ? { details } : {}),
  });
}
