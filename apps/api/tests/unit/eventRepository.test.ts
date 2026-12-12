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

  it('maps database event rows with decimal ticketPrice and builds parameterized search queries', async () => {
    const query = vi
      .fn()
      .mockResolvedValueOnce({ rows: [row] })
      .mockResolvedValueOnce({ rows: [{ ...row, total_count: '1' }] });
    const repo = new PostgresEventRepository({ query } as unknown as Pool);

    const byCode = await repo.findByEventCode(' con-101 ');
    expect(byCode?.ticketPrice).toBe(45.5);
    expect(query).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining('LOWER(TRIM(event_code))'),
      ['con-101']
    );

    const searchRes = await repo.search({
      name: 'Jazz',
      category: 'concert',
      minPrice: 20,
      maxPrice: 100,
      limit: 10,
      offset: 0
    });
    expect(searchRes.total).toBe(1);
    expect(searchRes.events[0]?.eventCode).toBe('CON-101');
  });

  it('atomically increments seats in addSeats', async () => {
    const query = vi.fn().mockResolvedValue({ rows: [{ ...row, seats_available: 130 }] });
    const repo = new PostgresEventRepository({ query } as unknown as Pool);

    const updated = await repo.addSeats(row.id, 50);
    expect(updated?.seatsAvailable).toBe(130);
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('seats_available = seats_available + $1'),
      [50, row.id]
    );
  });
});
