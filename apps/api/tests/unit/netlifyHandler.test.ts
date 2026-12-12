import serverlessHttp from 'serverless-http';
import { describe, expect, it, vi } from 'vitest';
import { composeCorsOrigin, createConfiguredApp } from '../../src/runtime.js';

describe('Netlify Serverless Express Runtime Adapter', () => {
  it('routes Netlify API Gateway events to Express /api/health and composes deploy origins', async () => {
    const corsOrigin = composeCorsOrigin({
      configuredOrigin: 'http://localhost:3000',
      siteUrl: 'https://stagepass.netlify.app',
      deployPrimeUrl: 'https://deploy-preview-9--stagepass.netlify.app'
    });

    expect(corsOrigin).toContain('https://stagepass.netlify.app');
    expect(corsOrigin).toContain('https://deploy-preview-9--stagepass.netlify.app');

    const mockPool = {
      query: vi.fn().mockResolvedValue({ rows: [{ ok: 1 }] }),
      connect: vi.fn(),
      end: vi.fn().mockResolvedValue(undefined)
    };

    const runtime = createConfiguredApp(
      {
        NODE_ENV: 'production',
        PORT: 4000,
        CORS_ORIGIN: corsOrigin,
        DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/test',
        DATABASE_SSL: false,
        SUPABASE_URL: 'https://example.supabase.co',
        SUPABASE_ANON_KEY: 'anon',
        SUPABASE_SERVICE_ROLE_KEY: 'service'
      },
      { pool: mockPool as never }
    );

    const handler = serverlessHttp(runtime.app);
    const result = (await handler(
      {
        httpMethod: 'GET',
        path: '/api/health',
        headers: { host: 'stagepass.netlify.app' },
        queryStringParameters: {},
        body: null,
        isBase64Encoded: false
      } as never,
      {} as never
    )) as { statusCode: number; body: string };

    expect(result.statusCode).toBe(200);
    const payload = JSON.parse(result.body) as { status: string; database: string };
    expect(payload.status).toBe('ok');
    expect(payload.database).toBe('connected');
  });
});
