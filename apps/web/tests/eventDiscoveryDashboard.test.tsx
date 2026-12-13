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

    const scrollBySpy = vi.fn();
    Object.defineProperty(HTMLElement.prototype, 'scrollBy', {
      configurable: true,
      value: scrollBySpy
    });
    await userEvent.click(screen.getByRole('button', { name: /scroll all upcoming events right/i }));
    await userEvent.click(screen.getByRole('button', { name: /scroll all upcoming events left/i }));
    expect(scrollBySpy).toHaveBeenCalledTimes(2);

    await userEvent.type(screen.getByLabelText(/search events/i), 'Nonexistent');
    await userEvent.click(screen.getByRole('button', { name: /apply filters/i }));

    await waitFor(() =>
      expect(screen.getByText(/no upcoming events match/i)).toBeInTheDocument()
    );
    expect(String(fetchMock.mock.calls[1]?.[0])).toContain('/api/events/search?');
  });

  it('toggles date & price filters, resets cleanly, and updates seat counts live after booking', async () => {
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
        json: async () => ({
          events: [sampleEvents[0]],
          meta: { total: 1, limit: 50, offset: 0 }
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ events: sampleEvents, meta: { total: 2, limit: 50, offset: 0 } })
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => ({
          booking: {
            id: 'bkg-live-1',
            userId: 'u-1',
            eventId: 'evt-1',
            tickets: 1,
            totalPrice: 75,
            status: 'confirmed',
            bookedAt: '2027-01-01T10:00:00.000Z',
            cancelledAt: null,
            event: sampleEvents[0]
          },
          event: { ...sampleEvents[0], seatsAvailable: 9 }
        })
      });
    vi.stubGlobal('fetch', fetchMock);

    renderDashboard();
    expect(await screen.findAllByText('Midnight Neon Symphony')).not.toHaveLength(0);

    await userEvent.click(screen.getByRole('button', { name: /date & price/i }));
    await userEvent.type(screen.getByLabelText(/min price/i), '50');
    await userEvent.click(screen.getByRole('tab', { name: /concert/i }));

    await waitFor(() =>
      expect(String(fetchMock.mock.calls[1]?.[0])).toContain('category=concert')
    );
    expect(String(fetchMock.mock.calls[1]?.[0])).toContain('minPrice=50');

    await userEvent.click(screen.getByRole('button', { name: /^reset$/i }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));

    const bookButtons = await screen.findAllByRole('button', {
      name: /book midnight neon symphony/i
    });
    await userEvent.click(bookButtons[0]!);
    await userEvent.click(await screen.findByRole('button', { name: /confirm booking/i }));
    await waitFor(() => expect(screen.getByText(/^Confirmed$/)).toBeInTheDocument());

    await userEvent.click(screen.getByRole('button', { name: /done/i }));
    await waitFor(() => expect(screen.getAllByText(/9 SEATS LEFT/i)).not.toHaveLength(0));
  });
});
