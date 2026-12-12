import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EventDiscoveryDashboard } from '../src/components/events/EventDiscoveryDashboard';
import { AuthContext, type AuthContextValue } from '../src/context/AuthContext';
import { netflixTheme } from '../src/theme/netflixTheme';
import type { EventRecord } from '../src/types/api';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/'
}));

const sampleEvents: EventRecord[] = [
  {
    id: 'evt-1',
    eventCode: 'CON-2027-01',
    name: 'Midnight Neon Symphony',
    venue: 'Royal Opera Dome, Mumbai',
    category: 'concert',
    dateTime: '2028-06-15T19:30:00.000Z',
    ticketPrice: 75,
    seatsAvailable: 10,
    createdAt: '',
    updatedAt: ''
  },
  {
    id: 'evt-2',
    eventCode: 'CNF-2027-02',
    name: 'Systems Craft Summit',
    venue: 'Convention Center, Bengaluru',
    category: 'conference',
    dateTime: '2028-07-20T09:00:00.000Z',
    ticketPrice: 120,
    seatsAvailable: 0,
    createdAt: '',
    updatedAt: ''
  }
];

function renderDashboard() {
  const authValue: AuthContextValue = {
    user: {
      id: 'u-1',
      name: 'Ada Patron',
      email: 'ada@example.com',
      role: 'user',
      createdAt: '',
      updatedAt: ''
    },
    token: 'jwt-valid',
    isLoading: false,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn()
  };

  return render(
    <ThemeProvider theme={netflixTheme}>
      <AuthContext.Provider value={authValue}>
        <EventDiscoveryDashboard />
      </AuthContext.Provider>
    </ThemeProvider>
  );
}

describe('EventDiscoveryDashboard', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('loads upcoming events, renders hero + category rails with zero pills, and supports filtering', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ events: sampleEvents, meta: { total: 2, limit: 50, offset: 0 } })
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ events: [], meta: { total: 0, limit: 50, offset: 0 } })
      });
    vi.stubGlobal('fetch', fetchMock);

    const { container } = renderDashboard();

    expect(await screen.findAllByText('Midnight Neon Symphony')).not.toHaveLength(0);
    expect(screen.getAllByText('Systems Craft Summit')).not.toHaveLength(0);
    expect(container.innerHTML).not.toContain('rounded-full');

    await userEvent.type(screen.getByLabelText(/search events/i), 'Nonexistent');
    await userEvent.click(screen.getByRole('button', { name: /apply filters/i }));

    await waitFor(() =>
      expect(screen.getByText(/no upcoming events match/i)).toBeInTheDocument()
    );
    expect(String(fetchMock.mock.calls[1]?.[0])).toContain('/api/events/search?');
  });
});
