import { describe, expect, it, vi } from 'vitest';
import type { NextFunction, Request, Response } from 'express';
import { createAuthMiddleware } from '../../src/middleware/authMiddleware.js';
import { requireAdmin } from '../../src/middleware/roleMiddleware.js';
import { ForbiddenError, UnauthorizedError } from '../../src/domain/errors.js';

describe('Auth & Role Middleware Edge Cases', () => {
  const res = {} as Response;

  it('rejects empty Bearer token and missing database account with UnauthorizedError', async () => {
    const tokenVerifier = { verify: vi.fn().mockResolvedValue({ sub: 'deleted-id', role: 'user' as const }) };
    const userRepository = {
      findById: vi.fn().mockResolvedValue(null),
      findByEmail: vi.fn(),
      create: vi.fn(),
      upsertFromAuth: vi.fn()
    };

    const middleware = createAuthMiddleware({ tokenVerifier, userRepository });

    const nextEmpty = vi.fn() as NextFunction;
    await middleware({ headers: { authorization: 'Bearer   ' } } as Request, res, nextEmpty);
    expect(nextEmpty).toHaveBeenCalledWith(expect.any(UnauthorizedError));

    const nextDeleted = vi.fn() as NextFunction;
    await middleware({ headers: { authorization: 'Bearer valid-jwt' } } as Request, res, nextDeleted);
    expect(nextDeleted).toHaveBeenCalledWith(expect.any(UnauthorizedError));
  });

  it('requireAdmin forwards UnauthorizedError when unauthenticated and ForbiddenError for user role', () => {
    const nextUnauth = vi.fn() as NextFunction;
    requireAdmin({} as Request, res, nextUnauth);
    expect(nextUnauth).toHaveBeenCalledWith(expect.any(UnauthorizedError));

    const nextForbidden = vi.fn() as NextFunction;
    requireAdmin(
      {
        user: {
          id: 'u1',
          name: 'Patron',
          email: 'p@example.com',
          role: 'user',
          createdAt: '',
          updatedAt: ''
        }
      } as Request,
      res,
      nextForbidden
    );
    expect(nextForbidden).toHaveBeenCalledWith(expect.any(ForbiddenError));
  });
});
