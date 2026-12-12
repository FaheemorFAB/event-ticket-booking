import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../domain/errors.js';

interface PgErrorShape {
  code?: string;
  constraint?: string;
  detail?: string;
}

function isPgError(error: unknown): error is PgErrorShape {
  return typeof error === 'object' && error !== null && 'code' in error && typeof (error as PgErrorShape).code === 'string';
}

/**
 * Returns a consistent 404 JSON error payload for unmatched API endpoints.
 */
export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.originalUrl} not found`
    }
  });
}

/**
 * Centralized Express error handler normalizing domain, validation, and database errors.
 */
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {})
      }
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed',
        details: err.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message
        }))
      }
    });
    return;
  }

  if (isPgError(err)) {
    if (err.code === '23505') {
      res.status(409).json({
        error: {
          code: 'CONFLICT',
          message: 'A record with the provided unique identifier already exists'
        }
      });
      return;
    }

    if (err.code === '23503') {
      res.status(409).json({
        error: {
          code: 'CONFLICT',
          message: 'Operation blocked by existing dependent records'
        }
      });
      return;
    }

    if (err.code === '23514' || err.code === '22P02') {
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid data value or constraint violation'
        }
      });
      return;
    }
  }

  if (process.env.NODE_ENV !== 'test') {
    console.error('[Unhandled Error]', err);
  }

  res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred'
    }
  });
}
