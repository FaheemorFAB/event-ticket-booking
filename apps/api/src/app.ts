import express, { type Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { createHealthRouter, type DatabaseHealthChecker } from './routes/healthRoutes.js';
import { errorHandler, notFoundHandler } from './middleware/errorMiddleware.js';

export interface AppDependencies {
  checkDatabaseHealth: DatabaseHealthChecker;
  corsOrigin: string;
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

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
