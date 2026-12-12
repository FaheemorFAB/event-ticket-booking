import { describe, expect, it, vi } from 'vitest';
import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { errorHandler, notFoundHandler } from '../../src/middleware/errorMiddleware.js';
import { ConflictError } from '../../src/domain/errors.js';

function createMockResponse() {
  const res = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis()
  };
  return res as unknown as Response & {
    status: ReturnType<typeof vi.fn>;
    json: ReturnType<typeof vi.fn>;
  };
}

describe('Centralized Error Middleware', () => {
  const req = { method: 'POST', originalUrl: '/api/events' } as Request;
  const next = vi.fn() as NextFunction;

  it('formats 404 for unknown routes', () => {
    const res = createMockResponse();
    notFoundHandler(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({
      error: { code: 'NOT_FOUND', message: 'Route POST /api/events not found' }
    });
  });

  it('formats AppError instances with status, code, and details', () => {
    const res = createMockResponse();
    errorHandler(new ConflictError('Duplicate event code'), req, res, next);
    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({
      error: { code: 'CONFLICT', message: 'Duplicate event code' }
    });
  });

  it('formats ZodError instances into 400 VALIDATION_ERROR with field paths', () => {
    const res = createMockResponse();
    const schema = z.object({ tickets: z.number().int().min(1) });
    const parsed = schema.safeParse({ tickets: 0 });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      errorHandler(parsed.error, req, res, next);
    }

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.objectContaining({
          code: 'VALIDATION_ERROR',
          message: 'Request validation failed'
        })
      })
    );
  });

  it('maps PostgreSQL unique, FK, and check constraint errors cleanly', () => {
    const uniqueRes = createMockResponse();
    errorHandler({ code: '23505' }, req, uniqueRes, next);
    expect(uniqueRes.status).toHaveBeenCalledWith(409);

    const fkRes = createMockResponse();
    errorHandler({ code: '23503' }, req, fkRes, next);
    expect(fkRes.status).toHaveBeenCalledWith(409);

    const checkRes = createMockResponse();
    errorHandler({ code: '23514' }, req, checkRes, next);
    expect(checkRes.status).toHaveBeenCalledWith(400);

    const uuidRes = createMockResponse();
    errorHandler({ code: '22P02' }, req, uuidRes, next);
    expect(uuidRes.status).toHaveBeenCalledWith(400);
  });

  it('hides internal details on unexpected errors', () => {
    const res = createMockResponse();
    errorHandler(new Error('secret db string leaked'), req, res, next);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      error: { code: 'INTERNAL_SERVER_ERROR', message: 'An unexpected error occurred' }
    });
  });
});
