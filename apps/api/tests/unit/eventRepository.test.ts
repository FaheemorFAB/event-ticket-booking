import { describe, expect, it, vi } from 'vitest';
import type { Pool } from 'pg';
import { PostgresEventRepository } from '../../src/repositories/eventRepository.js';

describe('PostgresEventRepository', () => {
  const row = {
    id: '550e8400-e29b-41d4-a716-446655440000',
    event_code: 'CON-101',
    name: 'Jazz Night',
    venue: 'Blue Note Hall',
    category: 'concert' as const,
    date_time: new Date('2027-08-01T20:00:00.000Z'),
    ticket_price_cents: 4550,
    seats_available: 80,
    created_at: new Date('2026-12-12T10:00:00.000Z'),
    updated_at: new Date('2026-12-12T10:00:00.000Z')
  };

  it('creates and fetches events by id and normalized eventCode', async () => {
    const query = vi
      .fn()
      .mockResolvedValueOnce({ rows: [row] })
      .mockResolvedValueOnce({ rows: [row] })
      .mockResolvedValueOnce({ rows: [row] })
      .mockResolvedValueOnce({ rows: [] });
    const repo = new PostgresEventRepository({ query } as unknown as Pool);

    const created = await repo.create({
      eventCode: ' CON-101 ',
      name: ' Jazz Night ',
      venue: ' Blue Note Hall ',
      category: 'concert',
      dateTime: '2027-08-01T20:00:00.000Z',
      ticketPriceCents: 4550,
      seatsAvailable: 80
    });
    expect(created.ticketPrice).toBe(45.5);

    const byId = await repo.findById(row.id);
    expect(byId?.id).toBe(row.id);

    const byCode = await repo.findByEventCode(' con-101 ');
    expect(byCode?.eventCode).toBe('CON-101');
    expect(query).toHaveBeenNthCalledWith(
      3,
      expect.stringContaining('LOWER(TRIM(event_code))'),
      ['con-101']
    );

    expect(await repo.findById('missing')).toBeNull();
  });

  it('lists upcoming events and builds parameterized multi-filter search queries with exact totals', async () => {
    const query = vi
      .fn()
      .mockResolvedValueOnce({ rows: [{ total: '2' }] })
      .mockResolvedValueOnce({ rows: [row] })
      .mockResolvedValueOnce({ rows: [{ total: '1' }] })
      .mockResolvedValueOnce({ rows: [row] });
    const repo = new PostgresEventRepository({ query } as unknown as Pool);

    const listed = await repo.listUpcoming({ includePast: false, limit: 10, offset: 0 });
    expect(listed.total).toBe(2);
    expect(listed.events).toHaveLength(1);

    const searched = await repo.search({
      name: 'Jazz_100%',
      q: 'Blue',
      venue: 'Hall',
      category: 'concert',
      startDate: '2027-01-01T00:00:00.000Z',
      endDate: '2028-01-01T00:00:00.000Z',
      minPrice: 20,
      maxPrice: 100,
      includePast: true,
      limit: 10,
      offset: 0
    });
    expect(searched.total).toBe(1);
    expect(searched.events[0]?.eventCode).toBe('CON-101');
    expect(query).toHaveBeenNthCalledWith(
      4,
      expect.stringContaining("ESCAPE '\\'"),
      expect.arrayContaining(['%Jazz\\_100\\%%', '%Blue%', '%Hall%', 'concert', 2000, 10000, 10, 0])
    );
  });

  it('updates fields dynamically, checks bookings, deletes, and atomically adds seats', async () => {
    const query = vi
      .fn()
      .mockResolvedValueOnce({ rows: [{ ...row, venue: 'New Dome' }] })
      .mockResolvedValueOnce({ rows: [row] })
      .mockResolvedValueOnce({ rows: [{ has_bookings: true }] })
      .mockResolvedValueOnce({ rows: [{ id: row.id }] })
      .mockResolvedValueOnce({ rows: [{ ...row, seats_available: 130 }] });
    const repo = new PostgresEventRepository({ query } as unknown as Pool);

    const updated = await repo.update(row.id, {
      eventCode: 'CON-101',
      name: 'Jazz Night',
      venue: 'New Dome',
      category: 'concert',
      dateTime: '2027-08-01T20:00:00.000Z',
      ticketPriceCents: 4550,
      seatsAvailable: 80
    });
    expect(updated?.venue).toBe('New Dome');

    const noopUpdate = await repo.update(row.id, {});
    expect(noopUpdate?.id).toBe(row.id);

    expect(await repo.hasBookings(row.id)).toBe(true);
    expect(await repo.delete(row.id)).toBe(true);

    const added = await repo.addSeats(row.id, 50);
    expect(added?.seatsAvailable).toBe(130);
    expect(query).toHaveBeenLastCalledWith(
      expect.stringContaining('seats_available = seats_available + $1'),
      [50, row.id]
    );
  });
});
