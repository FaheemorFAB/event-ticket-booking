import { describe, expect, it } from 'vitest';
import { parseEnv } from '../../src/config/env.js';

describe('Environment Configuration Parser', () => {
  it('parses valid environment variables with sensible defaults', () => {
    const parsed = parseEnv({
      DATABASE_URL: 'postgresql://postgres:secret@localhost:5432/stagepass'
    });

    expect(parsed.NODE_ENV).toBe('development');
    expect(parsed.PORT).toBe(4000);
    expect(parsed.CORS_ORIGIN).toBe('http://localhost:3000');
    expect(parsed.DATABASE_SSL).toBe(false);
    expect(parsed.DATABASE_URL).toBe('postgresql://postgres:secret@localhost:5432/stagepass');
  });

  it('coerces PORT and DATABASE_SSL and validates optional Supabase URL', () => {
    const parsed = parseEnv({
      NODE_ENV: 'production',
      PORT: '8080',
      DATABASE_URL: 'postgresql://postgres:secret@db.supabase.co:5432/postgres',
      DATABASE_SSL: 'true',
      SUPABASE_URL: 'https://demo.supabase.co',
      SUPABASE_ANON_KEY: 'anon-key',
      SUPABASE_SERVICE_ROLE_KEY: 'service-key'
    });

    expect(parsed.NODE_ENV).toBe('production');
    expect(parsed.PORT).toBe(8080);
    expect(parsed.DATABASE_SSL).toBe(true);
    expect(parsed.SUPABASE_URL).toBe('https://demo.supabase.co');
  });

  it('rejects missing DATABASE_URL and malformed SUPABASE_URL', () => {
    expect(() => parseEnv({})).toThrow(/DATABASE_URL/);
    expect(() =>
      parseEnv({
        DATABASE_URL: 'postgresql://localhost:5432/db',
        SUPABASE_URL: 'not-a-url'
      })
    ).toThrow(/SUPABASE_URL/);
  });
});
