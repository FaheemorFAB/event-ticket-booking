import React from 'react';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProtectedRoute } from '../src/components/layout/ProtectedRoute';
import { AuthContext, type AuthContextValue } from '../src/context/AuthContext';
import { netflixTheme } from '../src/theme/netflixTheme';

const replaceMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: replaceMock, push: vi.fn() })
}));

function renderGuard(authOverrides: Partial<AuthContextValue>, requireAdmin = false) {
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
        <ProtectedRoute requireAdmin={requireAdmin}>
          <div>Protected Secret Stage</div>
        </ProtectedRoute>
      </AuthContext.Provider>
    </ThemeProvider>
  );
}

describe('ProtectedRoute Guard', () => {
  beforeEach(() => {
    replaceMock.mockReset();
  });

  it('shows session verification state while loading', () => {
    renderGuard({ isLoading: true });
    expect(screen.getByText(/verifying stagepass session/i)).toBeInTheDocument();
  });

  it('redirects unauthenticated visitors to /login', () => {
    renderGuard({ user: null, isLoading: false });
    expect(replaceMock).toHaveBeenCalledWith('/login');
    expect(screen.queryByText(/protected secret stage/i)).not.toBeInTheDocument();
  });

  it('blocks standard patrons from admin-only routes with 403 Access Restricted', () => {
    renderGuard(
      {
        user: {
          id: 'u1',
          name: 'Patron',
          email: 'patron@example.com',
          role: 'user',
          createdAt: '',
          updatedAt: ''
        }
      },
      true
    );

    expect(screen.getByText(/access restricted/i)).toBeInTheDocument();
    expect(screen.queryByText(/403 \/\//i)).not.toBeInTheDocument();
    expect(screen.queryByText(/protected secret stage/i)).not.toBeInTheDocument();
  });

  it('renders protected children for authorized users and admins', () => {
    renderGuard(
      {
        user: {
          id: 'a1',
          name: 'Admin',
          email: 'admin@example.com',
          role: 'admin',
          createdAt: '',
          updatedAt: ''
        }
      },
      true
    );

    expect(screen.getByText(/protected secret stage/i)).toBeInTheDocument();
  });
});
