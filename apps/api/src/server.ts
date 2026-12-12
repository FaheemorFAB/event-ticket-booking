import { createApp } from './app.js';
import { checkDatabaseHealth, createDatabasePool } from './config/database.js';
import { loadEnv } from './config/env.js';

const env = loadEnv();
const pool = createDatabasePool(env.DATABASE_URL, env.DATABASE_SSL);

const app = createApp({
  checkDatabaseHealth: () => checkDatabaseHealth(pool),
  corsOrigin: env.CORS_ORIGIN
});

const server = app.listen(env.PORT, () => {
  console.log(`StagePass API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
});

async function shutdown(signal: string): Promise<void> {
  console.log(`Received ${signal}, shutting down gracefully...`);
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
