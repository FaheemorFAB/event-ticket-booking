import { describe, expect, it, vi } from 'vitest';
import type { Pool } from 'pg';
import request from 'supertest';
import { hashPassword, verifyPassword } from '../../src/domain/password.js';
import {
  LOCAL_JWT_ISSUER,
  LocalAuthGateway,
  type ILocalCredentialStore
} from '../../src/services/localAuthGateway.js';
import { SupabaseJwtVerifier } from '../../src/services/supabaseJwtVerifier.js';
import { UnauthorizedError } from '../../src/domain/errors.js';
import { PostgresUserRepository } from '../../src/repositories/userRepository.js';
import {
  createConfiguredApp,
  hasSupabaseAuthConfig,
  resolveLocalJwtSecret
} from '../../src/runtime.js';

const LOCAL_TEST_SECRET = 'local-stagepass-jwt-secret-minimum-32-chars';

describe('Password Hashing Utility (scrypt)', () => {
  it('hashes passwords with per-password random salt and verifies in constant time', () => {
    const first = hashPassword('CorrectHorse99!');
    const second = hashPassword('CorrectHorse99!');

    expect(first).toMatch(/^scrypt:[0-9a-f]{32}:[0-9a-f]{128}$/);
    expect(first).not.toBe(second);
    expect(verifyPassword('CorrectHorse99!', first)).toBe(true);
    expect(verifyPassword('WrongPassword!', first)).toBe(false);
    expect(verifyPassword('CorrectHorse99!', 'malformed-hash')).toBe(false);
  });
});

describe('LocalAuthGateway + Jose HS256 JWT', () => {
  it('registers with hashed credentials and issues JWT verifiable with LOCAL_JWT_ISSUER', async () => {
    const credentialStore: ILocalCredentialStore = {
      findCredentialsByEmail: vi.fn()
    };
    const gateway = new LocalAuthGateway(credentialStore, LOCAL_TEST_SECRET);
    const verifier = new SupabaseJwtVerifier({
      issuer: LOCAL_JWT_ISSUER,
      jwtSecret: LOCAL_TEST_SECRET
    });

    const registered = await gateway.registerUser({
      name: '  Ada Patron  ',
      email: 'ADA@StagePass.local',
      password: 'Password123!'
    });

    expect(registered.authUserId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    );
    expect(registered.name).toBe('Ada Patron');
    expect(registered.email).toBe('ada@stagepass.local');
    expect(registered.role).toBe('user');
    expect(registered.passwordHash).toBeDefined();
    expect(verifyPassword('Password123!', registered.passwordHash!)).toBe(true);

    const claims = await verifier.verify(registered.token);
    expect(claims).toEqual({
      sub: registered.authUserId,
      email: 'ada@stagepass.local',
      role: 'user'
    });
  });

  it('logs in valid local user and rejects missing or wrong passwords with UnauthorizedError', async () => {
    const storedHash = hashPassword('AdminSecret123!');
    const credentialStore: ILocalCredentialStore = {
      findCredentialsByEmail: vi
        .fn()
        .mockResolvedValueOnce({
          id: '11111111-1111-4111-8111-111111111111',
          name: 'StagePass Admin',
          email: 'admin@stagepass.local',
          role: 'admin',
          passwordHash: storedHash
        })
        .mockResolvedValueOnce({
          id: '11111111-1111-4111-8111-111111111111',
          name: 'StagePass Admin',
          email: 'admin@stagepass.local',
          role: 'admin',
          passwordHash: storedHash
        })
        .mockResolvedValueOnce(null)
    };

    const gateway = new LocalAuthGateway(credentialStore, LOCAL_TEST_SECRET);
    const verifier = new SupabaseJwtVerifier({
      issuer: LOCAL_JWT_ISSUER,
      jwtSecret: LOCAL_TEST_SECRET
    });

    const loginResult = await gateway.loginUser({
      email: 'ADMIN@StagePass.local',
      password: 'AdminSecret123!'
    });

    expect(loginResult.role).toBe('admin');
    const claims = await verifier.verify(loginResult.token);
    expect(claims.role).toBe('admin');

    await expect(
      gateway.loginUser({ email: 'admin@stagepass.local', password: 'WrongPassword!' })
    ).rejects.toThrow(UnauthorizedError);

    await expect(
      gateway.loginUser({ email: 'nobody@stagepass.local', password: 'Password123!' })
    ).rejects.toThrow(UnauthorizedError);
  });

  it('fetches credentials and persists hashed password via PostgresUserRepository', async () => {
    const query = vi
      .fn()
      .mockResolvedValueOnce({
        rows: [
          {
            id: 'user-1',
            name: 'Patron',
            email: 'patron@stagepass.local',
            role: 'user',
            password_hash: 'scrypt:abc:def'
          }
        ]
      })
      .mockResolvedValueOnce({
        rows: [
          {
            id: 'user-1',
            name: 'Patron',
            email: 'patron@stagepass.local',
            role: 'user',
            created_at: new Date('2026-12-13T00:00:00.000Z'),
            updated_at: new Date('2026-12-13T00:00:00.000Z')
          }
        ]
      });

    const repo = new PostgresUserRepository({ query } as unknown as Pool);
    const creds = await repo.findCredentialsByEmail('  PATRON@StagePass.local ');
    expect(creds).toEqual({
      id: 'user-1',
      name: 'Patron',
      email: 'patron@stagepass.local',
      role: 'user',
      passwordHash: 'scrypt:abc:def'
    });

    const created = await repo.create({
      id: 'user-1',
      name: 'Patron',
      email: 'patron@stagepass.local',
      role: 'user',
      passwordHash: 'scrypt:abc:def'
    });
    expect(created).not.toHaveProperty('passwordHash');
    expect(query).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('password_hash'),
      ['user-1', 'Patron', 'patron@stagepass.local', 'user', 'scrypt:abc:def']
    );
  });
});

describe('Runtime Auth Auto-Detection (Supabase vs Zero-Setup Local Mode)', () => {
  it('selects LocalAuthGateway automatically when Supabase env vars are absent and fails closed in production without JWT_SECRET', async () => {
    expect(hasSupabaseAuthConfig({})).toBe(false);
    expect(
      hasSupabaseAuthConfig({
        SUPABASE_URL: 'https://demo.supabase.co',
        SUPABASE_ANON_KEY: 'anon',
        SUPABASE_SERVICE_ROLE_KEY: 'service'
      })
    ).toBe(true);

    expect(() =>
      resolveLocalJwtSecret({ NODE_ENV: 'production' })
    ).toThrow(/JWT_SECRET/i);

    const storedUsers = new Map<
      string,
      { id: string; name: string; email: string; role: string; password_hash: string }
    >();

    const mockPool = {
      query: vi.fn(async (sql: string, params: unknown[] = []) => {
        if (sql.includes('WHERE LOWER(TRIM(email))') && sql.includes('password_hash')) {
          const entry = storedUsers.get(String(params[0]));
          return { rows: entry ? [entry] : [] };
        }
        if (sql.includes('WHERE LOWER(TRIM(email))')) {
          const entry = storedUsers.get(String(params[0]));
          return {
            rows: entry
              ? [
                  {
                    id: entry.id,
                    name: entry.name,
                    email: entry.email,
                    role: entry.role,
                    created_at: new Date(),
                    updated_at: new Date()
                  }
                ]
              : []
          };
        }
        if (sql.includes('WHERE id = $1')) {
          const match = [...storedUsers.values()].find((u) => u.id === params[0]);
          return {
            rows: match
              ? [
                  {
                    id: match.id,
                    name: match.name,
                    email: match.email,
                    role: match.role,
                    created_at: new Date(),
                    updated_at: new Date()
                  }
                ]
              : []
          };
        }
        if (sql.includes('INSERT INTO users')) {
          const [id, name, email, role, passwordHash] = params as string[];
          const record = {
            id,
            name,
            email,
            role,
            password_hash: passwordHash ?? ''
          };
          storedUsers.set(email, record);
          return {
            rows: [
              {
                id,
                name,
                email,
                role,
                created_at: new Date(),
                updated_at: new Date()
              }
            ]
          };
        }
        return { rows: [{ ok: 1 }] };
      }),
      connect: vi.fn(),
      end: vi.fn()
    };

    const runtime = createConfiguredApp(
      {
        NODE_ENV: 'development',
        PORT: 4000,
        CORS_ORIGIN: 'http://localhost:3000',
        DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/event_ticket_booking',
        DATABASE_SSL: false
      },
      { pool: mockPool as never }
    );

    const registerRes = await request(runtime.app).post('/api/auth/register').send({
      name: 'Local Reviewer',
      email: 'reviewer@stagepass.local',
      password: 'Password123!'
    });
    expect(registerRes.status).toBe(201);
    expect(registerRes.body.user.email).toBe('reviewer@stagepass.local');
    expect(registerRes.body.token).toBeTruthy();

    const loginRes = await request(runtime.app).post('/api/auth/login').send({
      email: 'reviewer@stagepass.local',
      password: 'Password123!'
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.token).toBeTruthy();

    const meRes = await request(runtime.app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${loginRes.body.token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe('reviewer@stagepass.local');
  });
});
