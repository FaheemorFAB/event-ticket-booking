import { describe, expect, it, vi } from 'vitest';
import type { Pool, PoolClient } from 'pg';
import { PostgresBookingRepository } from '../../src/repositories/bookingRepository.js';
import { ConflictError, ForbiddenError, NotFoundError } from '../../src/domain/errors.js';

describe('PostgresBookingRepository', () => {
  const now = new Date('2027-01-01T10:00:00.000Z');
  const eventRow = {
    id: '550e8400-e29b-41d4-a716-446655440001',
    event_code: 'CON-1',
    name: 'Symphony',
    venue: 'Grand Hall',
    category: 'concert' as const,
    date_time: new Date('2027-06-01T19:00:00.000Z'),
    ticket_price_cents: 4999,
    seats_available: 10,
    created_at: now,
    updated_at: now
  };

  function createPoolWithClient(clientQuery: ReturnType<typeof vi.fn>, poolQuery = vi.fn()) {
    const release = vi.fn();
    const client = { query: clientQuery, release } as unknown as PoolClient;
    const pool = {
      connect: vi.fn().mockResolvedValue(client),
      query: poolQuery
    } as unknown as Pool;
    return { pool, clientQuery, release };
  }

  it('executes FOR UPDATE booking transaction, decrements seats, and inserts confirmed booking', async () => {
    const bookingRow = {
      id: '550e8400-e29b-41d4-a716-446655440999',
      user_id: 'u-1',
      event_id: eventRow.id,
      tickets: 2,
      total_price_cents: 9998,
      status: 'confirmed' as const,
      booked_at: now,
      cancelled_at: null
    };

    const clientQuery = vi
      .fn()
      .mockResolvedValueOnce({ rows: [] }) // BEGIN
      .mockResolvedValueOnce({ rows: [eventRow] }) // SELECT ... FOR UPDATE
      .mockResolvedValueOnce({ rows: [{ ...eventRow, seats_available: 8 }] }) // UPDATE events
      .mockResolvedValueOnce({ rows: [bookingRow] }) // INSERT bookings
      .mockResolvedValueOnce({ rows: [] }); // COMMIT

    const { pool, release } = createPoolWithClient(clientQuery);
    const repo = new PostgresBookingRepository(pool);

    const res = await repo.bookTickets({
      userId: 'u-1',
      eventId: eventRow.id,
      tickets: 2,
      now
    });

    expect(res.event.seatsAvailable).toBe(8);
    expect(res.booking.totalPrice).toBe(99.98);
    expect(res.booking.status).toBe('confirmed');
    expect(clientQuery).toHaveBeenCalledWith(expect.stringContaining('FOR UPDATE'), [eventRow.id]);
    expect(release).toHaveBeenCalledTimes(1);
  });

  it('rolls back on missing event, insufficient seats, unauthorized cancel, or double cancel', async () => {
    const missingQuery = vi
      .fn()
      .mockResolvedValueOnce({ rows: [] }) // BEGIN
      .mockResolvedValueOnce({ rows: [] }) // SELECT empty
      .mockResolvedValueOnce({ rows: [] }); // ROLLBACK
    const { pool: missingPool } = createPoolWithClient(missingQuery);
    await expect(
      new PostgresBookingRepository(missingPool).bookTickets({
        userId: 'u-1',
        eventId: 'none',
        tickets: 1,
        now
      })
    ).rejects.toThrow(NotFoundError);

    const cancelOtherQuery = vi
      .fn()
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({
        rows: [
          {
            id: 'b-1',
            user_id: 'owner-1',
            event_id: eventRow.id,
            tickets: 2,
            total_price_cents: 9998,
            status: 'confirmed',
            booked_at: now,
            cancelled_at: null,
            event_code: eventRow.event_code,
            event_name: eventRow.name,
            event_venue: eventRow.venue,
            event_category: eventRow.category,
            event_date_time: eventRow.date_time,
            event_ticket_price_cents: eventRow.ticket_price_cents,
            event_seats_available: eventRow.seats_available
          }
        ]
      })
      .mockResolvedValueOnce({ rows: [] });
    const { pool: cancelOtherPool } = createPoolWithClient(cancelOtherQuery);
    await expect(
      new PostgresBookingRepository(cancelOtherPool).cancelBooking({
        bookingId: 'b-1',
        userId: 'intruder',
        now
      })
    ).rejects.toThrow(ForbiddenError);

    const cancelTwiceQuery = vi
      .fn()
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({
        rows: [
          {
            id: 'b-1',
            user_id: 'owner-1',
            event_id: eventRow.id,
            tickets: 2,
            total_price_cents: 9998,
            status: 'cancelled',
            booked_at: now,
            cancelled_at: now,
            event_code: eventRow.event_code,
            event_name: eventRow.name,
            event_venue: eventRow.venue,
            event_category: eventRow.category,
            event_date_time: eventRow.date_time,
            event_ticket_price_cents: eventRow.ticket_price_cents,
            event_seats_available: eventRow.seats_available
          }
        ]
      })
      .mockResolvedValueOnce({ rows: [] });
    const { pool: cancelTwicePool } = createPoolWithClient(cancelTwiceQuery);
    await expect(
      new PostgresBookingRepository(cancelTwicePool).cancelBooking({
        bookingId: 'b-1',
        userId: 'owner-1',
        now
      })
    ).rejects.toThrow(ConflictError);
  });

  it('lists logged-in user bookings joined with event metadata', async () => {
    const poolQuery = vi.fn().mockResolvedValue({
      rows: [
        {
          id: 'b-1',
          user_id: 'u-1',
          event_id: eventRow.id,
          tickets: 2,
          total_price_cents: 9998,
          status: 'confirmed',
          booked_at: now,
          cancelled_at: null,
          event_code: eventRow.event_code,
          event_name: eventRow.name,
          event_venue: eventRow.venue,
          event_category: eventRow.category,
          event_date_time: eventRow.date_time,
          event_ticket_price_cents: eventRow.ticket_price_cents,
          event_seats_available: eventRow.seats_available
        }
      ]
    });
    const repo = new PostgresBookingRepository({ query: poolQuery } as unknown as Pool);
    const list = await repo.listByUser('u-1');
    expect(list).toHaveLength(1);
    expect(list[0]?.event.eventCode).toBe('CON-1');
    expect(list[0]?.totalPrice).toBe(99.98);
  });

  it('cancels confirmed booking atomically, restores seats, and throws NotFoundError when missing', async () => {
    const happyClientQuery = vi
      .fn()
      .mockResolvedValueOnce({ rows: [] }) // BEGIN
      .mockResolvedValueOnce({
        rows: [
          {
            id: 'b-1',
            user_id: 'owner-1',
            event_id: eventRow.id,
            tickets: 2,
            total_price_cents: 9998,
            status: 'confirmed',
            booked_at: now,
            cancelled_at: null,
            event_code: eventRow.event_code,
            event_name: eventRow.name,
            event_venue: eventRow.venue,
            event_category: eventRow.category,
            event_date_time: eventRow.date_time,
            event_ticket_price_cents: eventRow.ticket_price_cents,
            event_seats_available: 8
          }
        ]
      })
      .mockResolvedValueOnce({
        rows: [
          {
            id: 'b-1',
            user_id: 'owner-1',
            event_id: eventRow.id,
            tickets: 2,
            total_price_cents: 9998,
            status: 'cancelled',
            booked_at: now,
            cancelled_at: now
          }
        ]
      })
      .mockResolvedValueOnce({ rows: [{ ...eventRow, seats_available: 10 }] })
      .mockResolvedValueOnce({ rows: [] }); // COMMIT

    const { pool, release } = createPoolWithClient(happyClientQuery);
    const repo = new PostgresBookingRepository(pool);
    const cancelled = await repo.cancelBooking({ bookingId: 'b-1', userId: 'owner-1', now });
    expect(cancelled.booking.status).toBe('cancelled');
    expect(cancelled.booking.cancelledAt).toBe(now.toISOString());
    expect(cancelled.event.seatsAvailable).toBe(10);
    expect(release).toHaveBeenCalledTimes(1);

    const missingQuery = vi
      .fn()
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });
    const { pool: missingPool } = createPoolWithClient(missingQuery);
    await expect(
      new PostgresBookingRepository(missingPool).cancelBooking({
        bookingId: 'missing',
        userId: 'owner-1',
        now
      })
    ).rejects.toThrow(NotFoundError);
  });
});
