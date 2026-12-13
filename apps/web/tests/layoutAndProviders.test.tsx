import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '../src/components/layout/AppProviders';
import { ScrollProgressBar } from '../src/components/layout/ScrollProgressBar';
import { CinemaNavbar } from '../src/components/layout/CinemaNavbar';
import { AuthContext, type AuthContextValue } from '../src/context/AuthContext';
import { THEME_STORAGE_KEY } from '../src/context/ThemeModeContext';
import { netflixTheme } from '../src/theme/netflixTheme';
import HomePage from '../src/app/page';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/'
}));

describe('AppProviders, ScrollProgressBar, and HomePage States', () => {
  afterEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
    vi.unstubAllGlobals();
  });

  it('hydrates stored dark theme through AppProviders and renders ScrollProgressBar with zero pills', () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, 'dark');

    const { container } = render(
      <AppProviders>
        <ScrollProgressBar />
        <main>StagePass Shell</main>
      </AppProviders>
    );

    expect(screen.getByText('StagePass Shell')).toBeInTheDocument();
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(container.querySelector('.origin-left')).toBeInTheDocument();
    expect(container.innerHTML).not.toContain('rounded-full');
  });

  it('renders loading placeholder while auth hydrates and EventDiscoveryDashboard when authenticated', async () => {
    const loadingAuth: AuthContextValue = {
      user: null,
      token: null,
      isLoading: true,
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn()
    };

    const { rerender } = render(
      <ThemeProvider theme={netflixTheme}>
        <AuthContext.Provider value={loadingAuth}>
          <HomePage />
        </AuthContext.Provider>
      </ThemeProvider>
    );

    expect(screen.getByText(/getting things ready/i)).toBeInTheDocument();

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ events: [], meta: { total: 0, limit: 50, offset: 0 } })
      })
    );

    rerender(
      <ThemeProvider theme={netflixTheme}>
        <AuthContext.Provider
          value={{
            ...loadingAuth,
            isLoading: false,
            user: {
              id: 'u-home-1',
              name: 'Ada Patron',
              email: 'ada@stagepass.local',
              role: 'user',
              createdAt: '',
              updatedAt: ''
            },
            token: 'jwt-token'
          }}
        >
          <HomePage />
        </AuthContext.Provider>
      </ThemeProvider>
    );

    expect(await screen.findByText(/no upcoming events match/i)).toBeInTheDocument();
  });

  it('supports hover/leave on landing mood cards and mobile drawer toggle in CinemaNavbar', async () => {
    const authValue: AuthContextValue = {
      user: null,
      token: null,
      isLoading: false,
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn()
    };

    render(
      <ThemeProvider theme={netflixTheme}>
        <AuthContext.Provider value={authValue}>
          <CinemaNavbar />
          <HomePage />
        </AuthContext.Provider>
      </ThemeProvider>
    );

    const moodCard = screen.getByRole('link', { name: /gigs and tours/i });
    fireEvent.mouseEnter(moodCard);
    fireEvent.mouseLeave(moodCard);

    await userEvent.click(screen.getByRole('button', { name: /open navigation menu/i }));
    const closeBtn = await screen.findByRole('button', { name: /close navigation menu/i });
    expect(closeBtn).toBeInTheDocument();
    await userEvent.click(closeBtn);
  });
});
