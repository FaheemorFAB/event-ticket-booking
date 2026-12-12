import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchUpcomingEvents, searchEvents } from '../src/lib/api/eventsApi';
import { bookEventTickets } from '../src/lib/api/bookingsApi';

describe('Events & Bookings Frontend API Modules', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('fetches upcoming events with Bearer token', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ events: [], meta: { total: 0, limit: 50, offset: 0 } })
    });
    vi.stubGlobal('fetch', fetchMock);

    await fetchUpcomingEvents('jwt-123');
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/events$/),
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({ Authorization: 'Bearer jwt-123' })
      })
    );
  });

  it('serializes multi-criteria search parameters onto /api/events/search', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ events: [], meta: { total: 0, limit: 50, offset: 0 } })
    });
    vi.stubGlobal('fetch', fetchMock);

    await searchEvents('jwt-123', {
      q: 'Neon',
      venue: 'Mumbai',
      category: 'concert',
      startDate: '2027-01-01T00:00:00.000Z',
      endDate: '2027-12-31T23:59:59.000Z',
      minPrice: 20,
      maxPrice: 150
    });

    const calledUrl = String(fetchMock.mock.calls[0]?.[0]);
    expect(calledUrl).toContain('/api/events/search?');
    expect(calledUrl).toContain('q=Neon');
    expect(calledUrl).toContain('venue=Mumbai');
    expect(calledUrl).toContain('category=concert');
    expect(calledUrl).toContain('minPrice=20');
    expect(calledUrl).toContain('maxPrice=150');
  });

  it('submits ticket reservation to POST /api/events/:id/book', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({ booking: { id: 'b1' }, event: { id: 'e1' } })
    });
    vi.stubGlobal('fetch', fetchMock);

    await bookEventTickets('jwt-123', 'e1', 3);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/events\/e1\/book$/),
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ tickets: 3 })
      })
    );
  });
});
