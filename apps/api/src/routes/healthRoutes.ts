import { Router } from 'express';

export type DatabaseHealthChecker = () => Promise<boolean>;

/**
 * Exposes GET /api/health to verify API readiness and database connectivity.
 */
export function createHealthRouter(checkDatabaseHealth: DatabaseHealthChecker): Router {
  const router = Router();

  router.get('/', async (_req, res, next) => {
    try {
      const connected = await checkDatabaseHealth();
      const statusCode = connected ? 200 : 503;

      res.status(statusCode).json({
        status: connected ? 'ok' : 'degraded',
        database: connected ? 'connected' : 'disconnected',
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
