import { Router, type RequestHandler } from 'express';
import rateLimit from 'express-rate-limit';
import { loginSchema, registerSchema } from '../domain/validators.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import type { AuthService } from '../services/authService.js';

export interface AuthRouterDeps {
  authService: AuthService;
  requireAuth: RequestHandler;
  rateLimiter?: RequestHandler;
}

/**
 * Exposes /api/auth/register, /api/auth/login, and /api/auth/me endpoints.
 */
export function createAuthRouter({ authService, requireAuth, rateLimiter }: AuthRouterDeps): Router {
  const router = Router();
  const limiter =
    rateLimiter ??
    rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 60,
      standardHeaders: true,
      legacyHeaders: false
    });

  router.post('/register', limiter, validateBody(registerSchema), async (req, res, next) => {
    try {
      const response = await authService.register(req.body);
      res.status(201).json(response);
    } catch (error) {
      next(error);
    }
  });

  router.post('/login', limiter, validateBody(loginSchema), async (req, res, next) => {
    try {
      const response = await authService.login(req.body);
      res.status(200).json(response);
    } catch (error) {
      next(error);
    }
  });

  router.get('/me', requireAuth, (req, res) => {
    res.status(200).json({ user: req.user });
  });

  return router;
}
