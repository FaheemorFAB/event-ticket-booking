import express, { type Express, type RequestHandler, type Router } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { createHealthRouter, type DatabaseHealthChecker } from './routes/healthRoutes.js';
import { createAuthRouter } from './routes/authRoutes.js';
import { createEventRouter } from './routes/eventRoutes.js';
import { createBookingRouter } from './routes/bookingRoutes.js';
import { errorHandler, notFoundHandler } from './middleware/errorMiddleware.js';
import type { AuthService } from './services/authService.js';
import type { BookingService } from './services/bookingService.js';
import type { EventService } from './services/eventService.js';

export interface ExtraRouterMount {
  path: string;
  router: Router;
}

export interface AppDependencies {
  checkDatabaseHealth: DatabaseHealthChecker;
  corsOrigin: string;
  authService?: AuthService;
  eventService?: EventService;
  bookingService?: BookingService;
  requireAuth?: RequestHandler;
  authRateLimiter?: RequestHandler;
  extraRouters?: ExtraRouterMount[];
}

/**
 * Builds the configured Express application without binding a network port,
 * enabling deterministic Supertest integration testing.
 */
export function createApp(deps: AppDependencies): Express {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: deps.corsOrigin.split(',').map((origin) => origin.trim()),
      credentials: true
    })
  );
  app.use(express.json({ limit: '1mb' }));

  app.use('/api/health', createHealthRouter(deps.checkDatabaseHealth));

  if (deps.authService && deps.requireAuth) {
    app.use(
      '/api/auth',
      createAuthRouter({
        authService: deps.authService,
        requireAuth: deps.requireAuth,
        rateLimiter: deps.authRateLimiter
      })
    );
  }

  if (deps.eventService && deps.requireAuth) {
    app.use(
      '/api/events',
      createEventRouter({
        eventService: deps.eventService,
        bookingService: deps.bookingService,
        requireAuth: deps.requireAuth
      })
    );
  }

  if (deps.bookingService && deps.requireAuth) {
    app.use(
      '/api/bookings',
      createBookingRouter({
        bookingService: deps.bookingService,
        requireAuth: deps.requireAuth
      })
    );
  }

  for (const extra of deps.extraRouters ?? []) {
    app.use(extra.path, extra.router);
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
