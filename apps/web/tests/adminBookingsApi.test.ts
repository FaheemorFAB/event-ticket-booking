import { afterEach, describe, expect, it, vi } from 'vitest';
import { cancelBooking, fetchMyBookings } from '../src/lib/api/bookingsApi';
import {
  addEventSeats,
  createEvent,
  deleteEvent,
  updateEvent
} from '../src/lib/api/eventsApi';

describe('My Bookings & Admin Events API Modules', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('fetches user bookings and posts booking cancellation', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ bookings: [] }) })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ booking: { id: 'b1', status: 'cancelled' }, event: { id: 'e1' } })
      });
    vi.stubGlobal('fetch', fetchMock);

    await fetchMyBookings('jwt-user');
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      expect.stringMatching(/\/api\/bookings\/me$/),
      expect.objectContaining({ method: 'GET' })
    );

    await cancelBooking('jwt-user', 'b1');
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      expect.stringMatching(/\/api\/bookings\/b1\/cancel$/),
      expect.objectContaining({ method: 'POST' })
    );
  });

  it('calls admin create, update, add-seats, and delete event endpoints', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ event: { id: 'e1' }, deleted: true })
    });
    vi.stubGlobal('fetch', fetchMock);

    await createEvent('jwt-admin', {
      eventCode: 'CON-9',
      name: 'Live Tour',
      venue: 'Dome',
      category: 'concert',
      dateTime: '2028-01-01T20:00:00.000Z',
      ticketPrice: 90,
      seatsAvailable: 100
    });
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      expect.stringMatching(/\/api\/events$/),
      expect.objectContaining({ method: 'POST' })
    );

    await updateEvent('jwt-admin', 'e1', { venue: 'New Dome' });
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      expect.stringMatching(/\/api\/events\/e1$/),
      expect.objectContaining({ method: 'PUT' })
    );

    await addEventSeats('jwt-admin', 'e1', 50);
    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      expect.stringMatching(/\/api\/events\/e1\/add-seats$/),
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ seats: 50 })
      })
    );

    await deleteEvent('jwt-admin', 'e1');
    expect(fetchMock).toHaveBeenNthCalledWith(
      4,
      expect.stringMatching(/\/api\/events\/e1$/),
      expect.objectContaining({ method: 'DELETE' })
    );
  });
});
