import { loadEnv } from './config/env.js';
import { createConfiguredApp } from './runtime.js';

const env = loadEnv();
const { app, pool } = createConfiguredApp(env);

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
