import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthFormCard } from '../src/components/auth/AuthFormCard';
import { AuthProvider } from '../src/context/AuthContext';
import { netflixTheme } from '../src/theme/netflixTheme';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/login'
}));

function renderWithProviders(ui: React.ReactElement) {
  return render(
    <ThemeProvider theme={netflixTheme}>
      <AuthProvider>{ui}</AuthProvider>
    </ThemeProvider>
  );
}

describe('AuthFormCard', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('validates registration password length client-side before calling API and forbids pills', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const { container } = renderWithProviders(<AuthFormCard initialMode="register" />);

    await userEvent.type(screen.getByLabelText(/full name/i), 'Ada Lovelace');
    await userEvent.type(screen.getByLabelText(/email address/i), 'ada@example.com');
    await userEvent.type(screen.getByLabelText(/^password/i), 'short');
    await userEvent.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/at least 8 characters/i);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(container.innerHTML).not.toContain('rounded-full');
  });

  it('submits valid login credentials, handles API errors cleanly, and notifies onSuccess', async () => {
    const onSuccess = vi.fn();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: async () => ({ error: { code: 'UNAUTHORIZED', message: 'Invalid email or password' } })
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
          token: 'valid-jwt'
        })
      });
    vi.stubGlobal('fetch', fetchMock);

    renderWithProviders(<AuthFormCard initialMode="login" onSuccess={onSuccess} />);

    await userEvent.type(screen.getByLabelText(/email address/i), 'ada@example.com');
    await userEvent.type(screen.getByLabelText(/^password/i), 'WrongPassword!');
    await userEvent.click(screen.getByRole('button', { name: /^sign in$/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/invalid email or password/i);
    expect(onSuccess).not.toHaveBeenCalled();

    await userEvent.clear(screen.getByLabelText(/^password/i));
    await userEvent.type(screen.getByLabelText(/^password/i), 'ValidPassword123!');
    await userEvent.click(screen.getByRole('button', { name: /^sign in$/i }));

    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
  });

  it('switches between tabs, toggles password visibility, and submits new account registration', async () => {
    const onSuccess = vi.fn();
    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 201,
      json: async () => ({
        user: {
          id: 'u2',
          name: 'Grace Hopper',
          email: 'grace@example.com',
          role: 'user',
          createdAt: '',
          updatedAt: ''
        },
        token: 'reg-jwt'
      })
    });
    vi.stubGlobal('fetch', fetchMock);

    renderWithProviders(<AuthFormCard initialMode="login" onSuccess={onSuccess} />);

    await userEvent.click(screen.getByRole('tab', { name: /create account/i }));
    await userEvent.type(screen.getByLabelText(/full name/i), 'Grace Hopper');
    await userEvent.type(screen.getByLabelText(/email address/i), 'grace@example.com');
    const passwordInput = screen.getByLabelText(/^password/i);
    await userEvent.type(passwordInput, 'Compiler123!');
    expect(passwordInput).toHaveAttribute('type', 'password');

    await userEvent.click(screen.getByRole('button', { name: /toggle password visibility/i }));
    expect(passwordInput).toHaveAttribute('type', 'text');

    await userEvent.click(screen.getByRole('button', { name: /create account/i }));
    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
  });

  it('updates the main heading and subtitle when switching between Sign In and Create Account tabs', async () => {
    renderWithProviders(<AuthFormCard initialMode="login" />);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/welcome back/i);

    await userEvent.click(screen.getByRole('tab', { name: /create account/i }));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/create an account/i);

    await userEvent.click(screen.getByRole('tab', { name: /sign in/i }));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/welcome back/i);
  });
});
