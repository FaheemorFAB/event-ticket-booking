import serverlessHttp from 'serverless-http';
import { loadEnv } from '../../apps/api/dist/config/env.js';
import { composeCorsOrigin, createConfiguredApp } from '../../apps/api/dist/runtime.js';

type ServerlessHandler = ReturnType<typeof serverlessHttp>;

let cachedHandler: ServerlessHandler | null = null;

function getHandler(): ServerlessHandler {
  if (!cachedHandler) {
    const baseEnv = loadEnv();
    const { app } = createConfiguredApp({
      ...baseEnv,
      CORS_ORIGIN: composeCorsOrigin({
        configuredOrigin: baseEnv.CORS_ORIGIN,
        siteUrl: process.env.URL,
        deployPrimeUrl: process.env.DEPLOY_PRIME_URL
      })
    });

    cachedHandler = serverlessHttp(app);
  }

  return cachedHandler;
}

export const handler = async (event: unknown, context: unknown) => {
  const fn = getHandler();
  return fn(event as Parameters<ServerlessHandler>[0], context as Parameters<ServerlessHandler>[1]);
};
