import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider, TOKEN_STORAGE_KEY, useAuth } from '../src/context/AuthContext';

function AuthProbe() {
  const { user, token, isLoading, login, register, logout } = useAuth();
  return (
    <div>
      <span data-testid="loading">{String(isLoading)}</span>
      <span data-testid="user">{user ? `${user.email}:${user.role}` : 'none'}</span>
      <span data-testid="token">{token ?? 'none'}</span>
      <button onClick={() => void login({ email: 'ada@example.com', password: 'Password123!' })}>
        Do Login
      </button>
      <button
        onClick={() =>
          void register({ name: 'Ada', email: 'ada@example.com', password: 'Password123!' })
        }
      >
        Do Register
      </button>
      <button onClick={logout}>Do Logout</button>
    </div>
  );
}

describe('AuthContext Lifecycle', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('hydrates authenticated session from persisted token and clears on logout', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'persisted-jwt');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          user: {
            id: 'u1',
            name: 'Ada',
            email: 'ada@example.com',
            role: 'admin',
            createdAt: '',
            updatedAt: ''
          }
        })
      })
    );

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    );

    await waitFor(() => expect(screen.getByTestId('loading')).toHaveTextContent('false'));
    expect(screen.getByTestId('user')).toHaveTextContent('ada@example.com:admin');
    expect(screen.getByTestId('token')).toHaveTextContent('persisted-jwt');

    await userEvent.click(screen.getByRole('button', { name: 'Do Logout' }));
    expect(screen.getByTestId('user')).toHaveTextContent('none');
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
  });

  it('evicts invalid persisted token on 401 and persists new token on login', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'stale-jwt');
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: async () => ({ error: { code: 'UNAUTHORIZED', message: 'Expired' } })
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          user: {
            id: 'u1',
            name: 'Ada',
            email: 'ada@example.com',
            role: 'user',
            createdAt: '',
            updatedAt: ''
          },
          token: 'fresh-jwt'
        })
      });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    );

    await waitFor(() => expect(screen.getByTestId('loading')).toHaveTextContent('false'));
    expect(screen.getByTestId('user')).toHaveTextContent('none');
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'Do Login' }));
    await waitFor(() => expect(screen.getByTestId('user')).toHaveTextContent('ada@example.com:user'));
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBe('fresh-jwt');
  });
});
