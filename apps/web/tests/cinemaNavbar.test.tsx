import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { describe, expect, it, vi } from 'vitest';
import { CinemaNavbar } from '../src/components/layout/CinemaNavbar';
import { AuthContext, type AuthContextValue } from '../src/context/AuthContext';
import { netflixTheme } from '../src/theme/netflixTheme';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/'
}));

function renderNavbar(authOverrides: Partial<AuthContextValue>) {
  const value: AuthContextValue = {
    user: null,
    token: null,
    isLoading: false,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    ...authOverrides
  };

  return render(
    <ThemeProvider theme={netflixTheme}>
      <AuthContext.Provider value={value}>
        <CinemaNavbar />
      </AuthContext.Provider>
    </ThemeProvider>
  );
}

describe('CinemaNavbar', () => {
  it('shows Sign In and Create Account actions when unauthenticated with zero pills', () => {
    const { container } = renderNavbar({ user: null });

    expect(screen.getByRole('link', { name: /sign in/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /create account/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /admin studio/i })).not.toBeInTheDocument();
    expect(container.innerHTML).not.toContain('rounded-full');
  });

  it('shows patron nav links without Admin Studio for standard users', async () => {
    const logout = vi.fn();
    renderNavbar({
      user: {
        id: 'u1',
        name: 'Patron Jane',
        email: 'jane@example.com',
        role: 'user',
        createdAt: '',
        updatedAt: ''
      },
      token: 'jwt',
      logout
    });

    expect(screen.getByRole('link', { name: /browse events/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /my bookings/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /admin studio/i })).not.toBeInTheDocument();
    expect(screen.getByText('Patron')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /sign out/i }));
    expect(logout).toHaveBeenCalledTimes(1);
  });

  it('shows Admin Studio link and ADMIN stamp for admin users', () => {
    renderNavbar({
      user: {
        id: 'a1',
        name: 'Chief Admin',
        email: 'admin@example.com',
        role: 'admin',
        createdAt: '',
        updatedAt: ''
      },
      token: 'jwt'
    });

    expect(screen.getByRole('link', { name: /admin studio/i })).toBeInTheDocument();
    expect(screen.getByText('Admin')).toBeInTheDocument();
  });

  it('renders an accessible Light/Dark mode toggle button when ThemeModeProvider is active', async () => {
    const { ThemeModeProvider } = await import('../src/context/ThemeModeContext');
    render(
      <ThemeModeProvider>
        <ThemeProvider theme={netflixTheme}>
          <AuthContext.Provider
            value={{
              user: null,
              token: null,
              isLoading: false,
              login: vi.fn(),
              register: vi.fn(),
              logout: vi.fn()
            }}
          >
            <CinemaNavbar />
          </AuthContext.Provider>
        </ThemeProvider>
      </ThemeModeProvider>
    );

    const toggle = screen.getByRole('button', { name: /switch to dark theme/i });
    expect(toggle).toBeInTheDocument();
    await userEvent.click(toggle);
    expect(screen.getByRole('button', { name: /switch to light theme/i })).toBeInTheDocument();
  });
});
