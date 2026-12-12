import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MyBookingsView } from '../src/components/bookings/MyBookingsView';
import { AuthContext, type AuthContextValue } from '../src/context/AuthContext';
import { netflixTheme } from '../src/theme/netflixTheme';
import type { BookingWithEvent } from '../src/types/api';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/bookings'
}));

const sampleBookings: BookingWithEvent[] = [
  {
    id: 'bkg-future',
    userId: 'u1',
    eventId: 'e1',
    tickets: 2,
    totalPrice: 150,
    status: 'confirmed',
    bookedAt: '2027-01-01T10:00:00.000Z',
    cancelledAt: null,
    event: {
      id: 'e1',
      eventCode: 'CON-2028',
      name: 'Future Rock Arena',
      venue: 'Mumbai Dome',
      category: 'concert',
      dateTime: '2028-08-01T19:00:00.000Z',
      ticketPrice: 75,
      seatsAvailable: 48
    }
  },
  {
    id: 'bkg-past',
    userId: 'u1',
    eventId: 'e2',
    tickets: 1,
    totalPrice: 40,
    status: 'confirmed',
    bookedAt: '2025-01-01T10:00:00.000Z',
    cancelledAt: null,
    event: {
      id: 'e2',
      eventCode: 'THT-2025',
      name: 'Past Stage Play',
      venue: 'Old Theatre',
      category: 'theatre',
      dateTime: '2025-05-01T19:00:00.000Z',
      ticketPrice: 40,
      seatsAvailable: 10
    }
  },
  {
    id: 'bkg-cancelled',
    userId: 'u1',
    eventId: 'e3',
    tickets: 3,
    totalPrice: 180,
    status: 'cancelled',
    bookedAt: '2027-01-02T10:00:00.000Z',
    cancelledAt: '2027-01-03T10:00:00.000Z',
    event: {
      id: 'e3',
      eventCode: 'SPT-2028',
      name: 'Cancelled Derby',
      venue: 'Stadium',
      category: 'sports',
      dateTime: '2028-09-01T18:00:00.000Z',
      ticketPrice: 60,
      seatsAvailable: 100
    }
  }
];

function renderBookingsView(nowMs = Date.parse('2027-02-01T00:00:00Z')) {
  const authValue: AuthContextValue = {
    user: {
      id: 'u1',
      name: 'Ada Patron',
      email: 'ada@example.com',
      role: 'user',
      createdAt: '',
      updatedAt: ''
    },
    token: 'jwt-user',
    isLoading: false,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn()
  };

  return render(
    <ThemeProvider theme={netflixTheme}>
      <AuthContext.Provider value={authValue}>
        <MyBookingsView nowMs={nowMs} />
      </AuthContext.Provider>
    </ThemeProvider>
  );
}

describe('MyBookingsView', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders bookings ledger, disables cancel on started/cancelled rows, and cancels future booking', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ bookings: sampleBookings })
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          booking: {
            ...sampleBookings[0],
            status: 'cancelled',
            cancelledAt: '2027-02-01T12:00:00.000Z'
          },
          event: { ...sampleBookings[0]!.event, seatsAvailable: 50 }
        })
      });
    vi.stubGlobal('fetch', fetchMock);

    const { container } = renderBookingsView();

    expect(await screen.findByText('Future Rock Arena')).toBeInTheDocument();
    expect(screen.getByText('Past Stage Play')).toBeInTheDocument();
    expect(screen.getByText('Cancelled Derby')).toBeInTheDocument();
    expect(container.innerHTML).not.toContain('rounded-full');

    const futureCancelBtn = screen.getByRole('button', { name: /cancel booking for future rock arena/i });
    const pastCancelBtn = screen.getByRole('button', { name: /event started - past stage play/i });
    const cancelledBtn = screen.getByRole('button', { name: /already cancelled - cancelled derby/i });

    expect(futureCancelBtn).toBeEnabled();
    expect(pastCancelBtn).toBeDisabled();
    expect(cancelledBtn).toBeDisabled();

    await userEvent.click(futureCancelBtn);
    await userEvent.click(await screen.findByRole('button', { name: /confirm cancellation/i }));

    await waitFor(() =>
      expect(screen.getByRole('button', { name: /already cancelled - future rock arena/i })).toBeDisabled()
    );
  });

  it('renders clean empty state when user has no bookings', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({ bookings: [] }) })
    );

    renderBookingsView();
    expect(await screen.findByText(/no reservations yet/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /browse upcoming events/i })).toBeInTheDocument();
  });
});
