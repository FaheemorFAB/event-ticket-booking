import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BookingModal } from '../src/components/events/BookingModal';
import { AuthContext, type AuthContextValue } from '../src/context/AuthContext';
import { netflixTheme } from '../src/theme/netflixTheme';
import type { EventRecord } from '../src/types/api';

function renderModal(event: EventRecord, onBooked = vi.fn(), onClose = vi.fn()) {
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
        <BookingModal event={event} open onClose={onClose} onBookingConfirmed={onBooked} />
      </AuthContext.Provider>
    </ThemeProvider>
  );
}

describe('BookingModal & TicketStubReceipt', () => {
  const sampleEvent: EventRecord = {
    id: 'evt-1',
    eventCode: 'THT-2027-04',
    name: 'The Crimson Stage Revue',
    venue: 'Prithvi Pavilion, Mumbai',
    category: 'theatre',
    dateTime: '2028-06-15T19:30:00.000Z',
    ticketPrice: 49.99,
    seatsAvailable: 3,
    createdAt: '',
    updatedAt: ''
  };

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('calculates total price live with bounded ticket stepper and reveals TicketStubReceipt on booking', async () => {
    const onBooked = vi.fn();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 201,
        json: async () => ({
          booking: {
            id: 'bkg-999',
            userId: 'u-1',
            eventId: 'evt-1',
            tickets: 2,
            totalPrice: 99.98,
            status: 'confirmed',
            bookedAt: '2027-01-01T10:00:00.000Z',
            cancelledAt: null,
            event: sampleEvent
          },
          event: { ...sampleEvent, seatsAvailable: 1 }
        })
      })
    );

    const { container } = renderModal(sampleEvent, onBooked);

    expect(screen.getByTestId('booking-total-due')).toHaveTextContent('$49.99');
    expect(screen.getByTestId('pass-strip')).toHaveTextContent('1 × $49.99');
    await userEvent.click(screen.getByRole('button', { name: /increase tickets/i }));
    expect(screen.getByTestId('booking-total-due')).toHaveTextContent('$99.98');
    expect(screen.getByTestId('pass-strip')).toHaveTextContent('2 × $49.99');

    await userEvent.click(screen.getByRole('button', { name: /confirm booking/i }));

    await waitFor(() => expect(screen.getByText(/^Confirmed$/)).toBeInTheDocument());
    expect(screen.getByText(/bkg-999/i)).toBeInTheDocument();
    expect(screen.getByTestId('ticket-barcode')).toBeInTheDocument();
    expect(onBooked).toHaveBeenCalledTimes(1);
    expect(container.innerHTML).not.toContain('rounded-full');
  });

  it('displays API error alert when booking fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 409,
        json: async () => ({
          error: { code: 'CONFLICT', message: 'Not enough seats remaining' }
        })
      })
    );

    renderModal(sampleEvent);
    await userEvent.click(screen.getByRole('button', { name: /confirm booking/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/not enough seats remaining/i);
  });
});
