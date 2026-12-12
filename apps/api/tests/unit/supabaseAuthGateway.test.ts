import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { SupabaseAuthGateway } from '../../src/services/supabaseAuthGateway.js';
import { AppError, ConflictError, UnauthorizedError } from '../../src/domain/errors.js';

function createMockSupabaseClients() {
  const adminClient = {
    auth: {
      admin: {
        createUser: vi.fn(),
        deleteUser: vi.fn()
      }
    }
  };
  const anonClient = {
    auth: {
      signInWithPassword: vi.fn()
    }
  };
  return {
    adminClient: adminClient as unknown as SupabaseClient,
    anonClient: anonClient as unknown as SupabaseClient,
    spies: { admin: adminClient.auth.admin, anon: anonClient.auth }
  };
}

describe('SupabaseAuthGateway', () => {
  it('registers user with locked user role and returns Supabase session JWT', async () => {
    const { adminClient, anonClient, spies } = createMockSupabaseClients();
    spies.admin.createUser.mockResolvedValue({
      data: { user: { id: 'supa-u-1' } },
      error: null
    });
    spies.anon.signInWithPassword.mockResolvedValue({
      data: { session: { access_token: 'supa-jwt-1' }, user: { id: 'supa-u-1' } },
      error: null
    });

    const gateway = new SupabaseAuthGateway(anonClient, adminClient);
    const res = await gateway.registerUser({
      name: 'Ada',
      email: 'ada@example.com',
      password: 'Password123!'
    });

    expect(spies.admin.createUser).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'ada@example.com',
        email_confirm: true,
        app_metadata: { role: 'user' }
      })
    );
    expect(res).toEqual({
      authUserId: 'supa-u-1',
      name: 'Ada',
      email: 'ada@example.com',
      role: 'user',
      token: 'supa-jwt-1'
    });
  });

  it('maps duplicate email Supabase responses to ConflictError', async () => {
    const { adminClient, anonClient, spies } = createMockSupabaseClients();
    spies.admin.createUser.mockResolvedValue({
      data: { user: null },
      error: { message: 'User already registered', status: 422 }
    });

    const gateway = new SupabaseAuthGateway(anonClient, adminClient);
    await expect(
      gateway.registerUser({ name: 'Ada', email: 'ada@example.com', password: 'Password123!' })
    ).rejects.toThrow(ConflictError);
  });

  it('cleans up created Supabase auth user if post-registration sign-in fails', async () => {
    const { adminClient, anonClient, spies } = createMockSupabaseClients();
    spies.admin.createUser.mockResolvedValue({
      data: { user: { id: 'supa-orphan' } },
      error: null
    });
    spies.anon.signInWithPassword.mockResolvedValue({
      data: { session: null, user: null },
      error: { message: 'Temporary auth outage' }
    });
    spies.admin.deleteUser.mockResolvedValue({ error: null });

    const gateway = new SupabaseAuthGateway(anonClient, adminClient);
    await expect(
      gateway.registerUser({ name: 'Ada', email: 'ada@example.com', password: 'Password123!' })
    ).rejects.toThrow(AppError);

    expect(spies.admin.deleteUser).toHaveBeenCalledWith('supa-orphan');
  });

  it('logs in user, resolves admin app_metadata role, and rejects invalid credentials', async () => {
    const { adminClient, anonClient, spies } = createMockSupabaseClients();
    spies.anon.signInWithPassword.mockResolvedValueOnce({
      data: {
        user: {
          id: 'supa-admin-1',
          email: 'admin@example.com',
          user_metadata: { name: 'Chief Admin' },
          app_metadata: { role: 'admin' }
        },
        session: { access_token: 'admin-jwt' }
      },
      error: null
    });

    const gateway = new SupabaseAuthGateway(anonClient, adminClient);
    const ok = await gateway.loginUser({ email: 'admin@example.com', password: 'Secret123!' });
    expect(ok).toEqual({
      authUserId: 'supa-admin-1',
      name: 'Chief Admin',
      email: 'admin@example.com',
      role: 'admin',
      token: 'admin-jwt'
    });

    spies.anon.signInWithPassword.mockResolvedValueOnce({
      data: { user: null, session: null },
      error: { message: 'Invalid login credentials' }
    });
    await expect(
      gateway.loginUser({ email: 'admin@example.com', password: 'Wrong' })
    ).rejects.toThrow(UnauthorizedError);
  });
});
