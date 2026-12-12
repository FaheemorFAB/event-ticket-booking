import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import { SignJWT } from 'jose';
import { createApp } from '../../src/app.js';
import { AuthService } from '../../src/services/authService.js';
import { SupabaseJwtVerifier } from '../../src/services/supabaseJwtVerifier.js';
import { createAuthMiddleware } from '../../src/middleware/authMiddleware.js';
import { requireAdmin } from '../../src/middleware/roleMiddleware.js';
import { ConflictError, UnauthorizedError } from '../../src/domain/errors.js';
import type { IAuthGateway } from '../../src/domain/authGateway.js';
import type { IUserRepository } from '../../src/repositories/userRepository.js';
import type { UserProfile } from '../../src/types/domain.js';

const TEST_SECRET = 'super-secret-supabase-jwt-test-key-32-chars';

function createInMemoryUserRepo(seedUsers: UserProfile[] = []): IUserRepository {
  const users = new Map<string, UserProfile>(seedUsers.map((u) => [u.id, u]));

  return {
    async findById(id) {
      return users.get(id) ?? null;
    },
    async findByEmail(email) {
      const normalized = email.trim().toLowerCase();
      for (const user of users.values()) {
        if (user.email.toLowerCase() === normalized) return user;
      }
      return null;
    },
    async create(input) {
      const now = new Date().toISOString();
      const user: UserProfile = {
        id: input.id,
        name: input.name,
        email: input.email.toLowerCase(),
        role: input.role,
        createdAt: now,
        updatedAt: now
      };
      users.set(user.id, user);
      return user;
    },
    async upsertFromAuth(input) {
      const existing = users.get(input.id);
      if (existing) return existing;
      const now = new Date().toISOString();
      const user: UserProfile = {
        id: input.id,
        name: input.name,
        email: input.email.toLowerCase(),
        role: input.role,
        createdAt: now,
        updatedAt: now
      };
      users.set(user.id, user);
      return user;
    }
  };
}

async function signTestToken(sub: string, email: string, role: 'user' | 'admin') {
  return new SignJWT({ email, app_metadata: { role } })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(sub)
    .setIssuer('https://demo.supabase.co/auth/v1')
    .setAudience('authenticated')
    .setIssuedAt()
    .setExpirationTime('1h')
    .sign(new TextEncoder().encode(TEST_SECRET));
}

describe('Auth Routes & RBAC Middleware Contract', () => {
  function setupTestContext(initialUsers: UserProfile[] = []) {
    const userRepo = createInMemoryUserRepo(initialUsers);
    const tokenVerifier = new SupabaseJwtVerifier({
      supabaseUrl: 'https://demo.supabase.co',
      jwtSecret: TEST_SECRET
    });

    const authGateway: IAuthGateway = {
      registerUser: vi.fn(async ({ name, email }) => {
        const existing = await userRepo.findByEmail(email);
        if (existing) throw new ConflictError('An account with this email already exists');
        const id = `user-${Math.random().toString(36).slice(2, 10)}`;
        const token = await signTestToken(id, email, 'user');
        return { authUserId: id, name, email, role: 'user', token };
      }),
      loginUser: vi.fn(async ({ email, password }) => {
        const existing = await userRepo.findByEmail(email);
        if (!existing || password !== 'ValidPassword123!') {
          throw new UnauthorizedError('Invalid email or password');
        }
        const token = await signTestToken(existing.id, existing.email, existing.role);
        return {
          authUserId: existing.id,
          name: existing.name,
          email: existing.email,
          role: existing.role,
          token
        };
      }),
      deleteAuthUser: vi.fn(async () => undefined)
    };

    const authService = new AuthService(authGateway, userRepo);
    const requireAuth = createAuthMiddleware({ tokenVerifier, userRepository: userRepo });

    const adminProbeRouter = express.Router();
    adminProbeRouter.get('/admin-check', requireAuth, requireAdmin, (req, res) => {
      res.status(200).json({ ok: true, adminId: req.user?.id });
    });

    const app = createApp({
      checkDatabaseHealth: vi.fn().mockResolvedValue(true),
      corsOrigin: 'http://localhost:3000',
      authService,
      requireAuth,
      extraRouters: [{ path: '/api/probe', router: adminProbeRouter }]
    });

    return { app, userRepo };
  }

  it('POST /api/auth/register creates user, ignores client role field, and blocks duplicate emails', async () => {
    const { app } = setupTestContext();

    const res = await request(app).post('/api/auth/register').send({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      password: 'ValidPassword123!',
      role: 'admin'
    });

    expect(res.status).toBe(201);
    expect(res.body.user.email).toBe('ada@example.com');
    expect(res.body.user.role).toBe('user');
    expect(typeof res.body.token).toBe('string');

    const dupRes = await request(app).post('/api/auth/register').send({
      name: 'Ada Clone',
      email: 'ADA@example.com',
      password: 'ValidPassword123!'
    });

    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe('CONFLICT');
  });

  it('POST /api/auth/login returns JWT on valid credentials and 401 on invalid credentials', async () => {
    const { app } = setupTestContext([
      {
        id: 'u-1',
        name: 'Patron',
        email: 'patron@example.com',
        role: 'user',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }
    ]);

    const okRes = await request(app).post('/api/auth/login').send({
      email: 'patron@example.com',
      password: 'ValidPassword123!'
    });

    expect(okRes.status).toBe(200);
    expect(okRes.body.user.email).toBe('patron@example.com');
    expect(typeof okRes.body.token).toBe('string');

    const badRes = await request(app).post('/api/auth/login').send({
      email: 'patron@example.com',
      password: 'WrongPassword!'
    });

    expect(badRes.status).toBe(401);
    expect(badRes.body.error.code).toBe('UNAUTHORIZED');
  });

  it('GET /api/auth/me requires valid Bearer JWT and rejects missing or malformed tokens', async () => {
    const { app } = setupTestContext([
      {
        id: 'u-1',
        name: 'Patron',
        email: 'patron@example.com',
        role: 'user',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }
    ]);

    const unauth = await request(app).get('/api/auth/me');
    expect(unauth.status).toBe(401);

    const malformed = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid.jwt.token');
    expect(malformed.status).toBe(401);

    const token = await signTestToken('u-1', 'patron@example.com', 'user');
    const ok = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(ok.status).toBe(200);
    expect(ok.body.user.id).toBe('u-1');
  });

  it('requireAdmin rejects standard users with 403 and allows admin users', async () => {
    const { app } = setupTestContext([
      {
        id: 'u-1',
        name: 'Patron',
        email: 'patron@example.com',
        role: 'user',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      },
      {
        id: 'a-1',
        name: 'Admin',
        email: 'admin@example.com',
        role: 'admin',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }
    ]);

    const userToken = await signTestToken('u-1', 'patron@example.com', 'user');
    const adminToken = await signTestToken('a-1', 'admin@example.com', 'admin');

    const forbiddenRes = await request(app)
      .get('/api/probe/admin-check')
      .set('Authorization', `Bearer ${userToken}`);
    expect(forbiddenRes.status).toBe(403);
    expect(forbiddenRes.body.error.code).toBe('FORBIDDEN');

    const allowedRes = await request(app)
      .get('/api/probe/admin-check')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(allowedRes.status).toBe(200);
    expect(allowedRes.body.adminId).toBe('a-1');
  });
});
