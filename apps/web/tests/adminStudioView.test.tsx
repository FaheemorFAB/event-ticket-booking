import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AdminStudioView } from '../src/components/admin/AdminStudioView';
import { AuthContext, type AuthContextValue } from '../src/context/AuthContext';
import { netflixTheme } from '../src/theme/netflixTheme';
import type { EventRecord } from '../src/types/api';

const initialEvents: EventRecord[] = [
  {
    id: 'evt-1',
    eventCode: 'CON-101',
    name: 'Obsidian Orchestra',
    venue: 'Grand Hall',
    category: 'concert',
    dateTime: '2028-06-15T19:30:00.000Z',
    ticketPrice: 80,
    seatsAvailable: 40,
    createdAt: '',
    updatedAt: ''
  }
];

function renderAdminStudio() {
  const authValue: AuthContextValue = {
    user: {
      id: 'admin-1',
      name: 'Chief Admin',
      email: 'admin@example.com',
      role: 'admin',
      createdAt: '',
      updatedAt: ''
    },
    token: 'jwt-admin',
    isLoading: false,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn()
  };

  return render(
    <ThemeProvider theme={netflixTheme}>
      <AuthContext.Provider value={authValue}>
        <AdminStudioView />
      </AuthContext.Provider>
    </ThemeProvider>
  );
}

describe('AdminStudioView', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('creates an event, adds seats, edits details, and deletes cleanly with zero pills', async () => {
    const user = userEvent.setup({ delay: null });
    const createdEvent: EventRecord = {
      id: 'evt-2',
      eventCode: 'CNF-202',
      name: 'Cloud Architecture Summit',
      venue: 'Tech Dome',
      category: 'conference',
      dateTime: '2028-09-01T10:00:00.000Z',
      ticketPrice: 150,
      seatsAvailable: 100,
      createdAt: '',
      updatedAt: ''
    };

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ events: initialEvents, meta: { total: 1, limit: 100, offset: 0 } })
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => ({ event: createdEvent })
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ event: { ...createdEvent, seatsAvailable: 150 } })
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ event: { ...createdEvent, venue: 'Expo Arena', seatsAvailable: 150 } })
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ deleted: true, id: 'evt-2' })
      });
    vi.stubGlobal('fetch', fetchMock);

    const { container } = renderAdminStudio();

    expect(await screen.findByText('Obsidian Orchestra')).toBeInTheDocument();
    expect(container.innerHTML).not.toContain('rounded-full');

    await user.click(screen.getByRole('button', { name: /add new event/i }));
    await user.type(screen.getByLabelText(/event code/i), 'CNF-202');
    await user.type(screen.getByLabelText(/event name/i), 'Cloud Architecture Summit');
    await user.type(screen.getByLabelText(/venue/i), 'Tech Dome');
    await user.type(screen.getByLabelText(/date & time/i), '2028-09-01T10:00');
    await user.type(screen.getByLabelText(/ticket price/i), '150');
    await user.type(screen.getByLabelText(/initial seats/i), '100');
    await user.click(screen.getByRole('button', { name: /create event/i }));

    expect(await screen.findByText('Cloud Architecture Summit')).toBeInTheDocument();

    await user.click(
      await screen.findByRole('button', { name: /add seats to cloud architecture summit/i })
    );
    await user.click(await screen.findByRole('button', { name: /\+50 seats/i }));
    await user.click(screen.getByRole('button', { name: /confirm seats/i }));
    await waitFor(() => expect(screen.getByText('150')).toBeInTheDocument());

    await user.click(await screen.findByRole('button', { name: /edit cloud architecture summit/i }));
    const venueInput = await screen.findByLabelText(/venue/i);
    await user.clear(venueInput);
    await user.type(venueInput, 'Expo Arena');
    await user.click(screen.getByRole('button', { name: /save changes/i }));
    await waitFor(() => expect(screen.getByText('Expo Arena')).toBeInTheDocument());

    await user.click(
      await screen.findByRole('button', { name: /delete cloud architecture summit/i })
    );
    await user.click(await screen.findByRole('button', { name: /confirm delete/i }));
    await waitFor(() => expect(screen.queryByText('Cloud Architecture Summit')).not.toBeInTheDocument());
  }, 15000);

  it('displays conflict error alert when deleting an event blocked by existing bookings', async () => {
    const user = userEvent.setup({ delay: null });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ events: initialEvents, meta: { total: 1, limit: 100, offset: 0 } })
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 409,
        json: async () => ({
          error: { code: 'CONFLICT', message: 'Cannot delete event with existing booking records' }
        })
      });
    vi.stubGlobal('fetch', fetchMock);

    renderAdminStudio();
    expect(await screen.findByText('Obsidian Orchestra')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /delete obsidian orchestra/i }));
    await user.click(await screen.findByRole('button', { name: /confirm delete/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/existing booking records/i);
  });
});
