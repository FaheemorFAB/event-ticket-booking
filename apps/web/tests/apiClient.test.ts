import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiClientError, apiFetch } from '../src/lib/api/client';
import { fetchCurrentUser, loginUser, registerUser } from '../src/lib/api/authApi';

describe('API Client & Auth API', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends Bearer authorization header and parses JSON payloads cleanly', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        user: { id: 'u1', name: 'Ada', email: 'ada@example.com', role: 'user' }
      })
    });
    vi.stubGlobal('fetch', fetchMock);

    const data = await fetchCurrentUser('jwt-token-abc');
    expect(data.user.email).toBe('ada@example.com');
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/auth\/me$/),
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer jwt-token-abc'
        })
      })
    );
  });

  it('throws ApiClientError with structured code and triggers onUnauthorized on 401', async () => {
    const onUnauthorized = vi.fn();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({
          error: { code: 'UNAUTHORIZED', message: 'Token expired' }
        })
      })
    );

    await expect(
      apiFetch('/api/bookings/me', { token: 'expired', onUnauthorized })
    ).rejects.toMatchObject({
      name: 'ApiClientError',
      status: 401,
      code: 'UNAUTHORIZED',
      message: 'Token expired'
    });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('posts login and register payloads to /api/auth endpoints', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({
        user: { id: 'u1', name: 'Ada', email: 'ada@example.com', role: 'user' },
        token: 'jwt-123'
      })
    });
    vi.stubGlobal('fetch', fetchMock);

    const reg = await registerUser({
      name: 'Ada',
      email: 'ada@example.com',
      password: 'Password123!'
    });
    expect(reg.token).toBe('jwt-123');
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringMatching(/\/api\/auth\/register$/),
      expect.objectContaining({ method: 'POST' })
    );

    await loginUser({ email: 'ada@example.com', password: 'Password123!' });
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringMatching(/\/api\/auth\/login$/),
      expect.objectContaining({ method: 'POST' })
    );
  });

  it('constructs ApiClientError cleanly for non-JSON error bodies', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 503,
        json: async () => {
          throw new Error('not json');
        }
      })
    );

    await expect(apiFetch('/api/health')).rejects.toBeInstanceOf(ApiClientError);
  });
});
