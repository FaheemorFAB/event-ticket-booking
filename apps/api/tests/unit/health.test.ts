import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';

describe('Health & Error Middleware Contract', () => {
  it('returns 200 OK with connected database status when DB check passes', async () => {
    const app = createApp({
      checkDatabaseHealth: vi.fn().mockResolvedValue(true),
      corsOrigin: 'http://localhost:3000'
    });

    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ok');
    expect(response.body.database).toBe('connected');
    expect(typeof response.body.timestamp).toBe('string');
    expect(response.headers['x-content-type-options']).toBe('nosniff');
  });

  it('returns 503 Service Unavailable when database check fails', async () => {
    const app = createApp({
      checkDatabaseHealth: vi.fn().mockResolvedValue(false),
      corsOrigin: 'http://localhost:3000'
    });

    const response = await request(app).get('/api/health');

    expect(response.status).toBe(503);
    expect(response.body.status).toBe('degraded');
    expect(response.body.database).toBe('disconnected');
  });

  it('returns structured 404 JSON error envelope for unknown routes', async () => {
    const app = createApp({
      checkDatabaseHealth: vi.fn().mockResolvedValue(true),
      corsOrigin: 'http://localhost:3000'
    });

    const response = await request(app).get('/api/unknown-route');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: {
        code: 'NOT_FOUND',
        message: 'Route GET /api/unknown-route not found'
      }
    });
  });
});
