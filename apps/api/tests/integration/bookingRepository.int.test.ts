import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Pool } from 'pg';
import { createDatabasePool } from '../../src/config/database.js';
import { runMigrations } from '../../src/db/migrate.js';
import { PostgresBookingRepository } from '../../src/repositories/bookingRepository.js';
import { PostgresEventRepository } from '../../src/repositories/eventRepository.js';
import { PostgresUserRepository } from '../../src/repositories/userRepository.js';
import { ConflictError, ForbiddenError } from '../../src/domain/errors.js';

const testDbUrl = process.env.TEST_DATABASE_URL;

describe.runIf(Boolean(testDbUrl))('PostgresBookingRepository Concurrency & Domain Rules Integration', () => {
  let pool: Pool;
  let userRepo: PostgresUserRepository;
  let eventRepo: PostgresEventRepository;
  let bookingRepo: PostgresBookingRepository;

  beforeAll(async () => {
    pool = createDatabasePool(testDbUrl!, false);
    const client = await pool.connect();
    try {
      await runMigrations(client);
    } finally {
      client.release();
    }
    userRepo = new PostgresUserRepository(pool);
    eventRepo = new PostgresEventRepository(pool);
    bookingRepo = new PostgresBookingRepository(pool);
  });

  afterAll(async () => {
    await pool.end();
  });

  it('prevents overselling under concurrent parallel booking requests and prevents double-cancel seat inflation', async () => {
    const userId = randomUUID();
    await userRepo.create({
      id: userId,
      name: 'Concurrency Patron',
      email: `conc-${userId}@stagepass.test`,
      role: 'user'
    });

    const event = await eventRepo.create({
      eventCode: `CONC-${Date.now()}`,
      name: 'High Demand Tour',
      venue: 'Apex Dome',
      category: 'concert',
      dateTime: '2028-06-01T19:00:00.000Z',
      ticketPriceCents: 5000,
      seatsAvailable: 5
    });

    const now = new Date('2027-01-01T00:00:00.000Z');
    const parallelAttempts = Array.from({ length: 8 }, () =>
      bookingRepo.bookTickets({ userId, eventId: event.id, tickets: 1, now })
    );

    const outcomes = await Promise.allSettled(parallelAttempts);
    const successes = outcomes.filter((o) => o.status === 'fulfilled');
    const failures = outcomes.filter((o) => o.status === 'rejected');

    expect(successes).toHaveLength(5);
    expect(failures).toHaveLength(3);
    for (const fail of failures) {
      expect((fail as PromiseRejectedResult).reason).toBeInstanceOf(ConflictError);
    }

    const updatedAfterBook = await eventRepo.findById(event.id);
    expect(updatedAfterBook?.seatsAvailable).toBe(0);

    const firstBookingId = (
      successes[0] as PromiseFulfilledResult<Awaited<ReturnType<typeof bookingRepo.bookTickets>>>
    ).value.booking.id;
    const cancelOutcomes = await Promise.allSettled([
      bookingRepo.cancelBooking({ bookingId: firstBookingId, userId, now }),
      bookingRepo.cancelBooking({ bookingId: firstBookingId, userId, now })
    ]);

    expect(cancelOutcomes.filter((o) => o.status === 'fulfilled')).toHaveLength(1);
    expect(cancelOutcomes.filter((o) => o.status === 'rejected')).toHaveLength(1);

    const updatedAfterCancel = await eventRepo.findById(event.id);
    expect(updatedAfterCancel?.seatsAvailable).toBe(1);

    await pool.query('DELETE FROM bookings WHERE event_id = $1', [event.id]);
    await pool.query('DELETE FROM events WHERE id = $1', [event.id]);
    await pool.query('DELETE FROM users WHERE id = $1', [userId]);
  });

  it('rejects past-event booking, rejects post-start cancellation without restoring seats, and blocks non-owner cancellation in PostgreSQL', async () => {
    const ownerId = randomUUID();
    const otherUserId = randomUUID();
    await userRepo.create({
      id: ownerId,
      name: 'Owner Patron',
      email: `owner-${ownerId}@stagepass.test`,
      role: 'user'
    });
    await userRepo.create({
      id: otherUserId,
      name: 'Other Patron',
      email: `other-${otherUserId}@stagepass.test`,
      role: 'user'
    });

    const event = await eventRepo.create({
      eventCode: `PASTCAN-${Date.now()}`,
      name: 'Midnight Time Boundary Show',
      venue: 'Metro Theatre',
      category: 'theatre',
      dateTime: '2027-06-01T19:00:00.000Z',
      ticketPriceCents: 4999,
      seatsAvailable: 10
    });

    // Reject booking after start time
    await expect(
      bookingRepo.bookTickets({
        userId: ownerId,
        eventId: event.id,
        tickets: 2,
        now: new Date('2027-06-01T19:00:01.000Z')
      })
    ).rejects.toThrow(ConflictError);

    // Book 3 tickets before start time -> totalPrice = 149.97 exact cents math
    const booked = await bookingRepo.bookTickets({
      userId: ownerId,
      eventId: event.id,
      tickets: 3,
      now: new Date('2027-05-01T00:00:00.000Z')
    });
    expect(booked.booking.totalPrice).toBe(149.97);
    expect(booked.event.seatsAvailable).toBe(7);

    // Non-owner cancellation blocked with ForbiddenError
    await expect(
      bookingRepo.cancelBooking({
        bookingId: booked.booking.id,
        userId: otherUserId,
        now: new Date('2027-05-02T00:00:00.000Z')
      })
    ).rejects.toThrow(ForbiddenError);

    // Cancellation after event start blocked with ConflictError and seats remain decremented
    await expect(
      bookingRepo.cancelBooking({
        bookingId: booked.booking.id,
        userId: ownerId,
        now: new Date('2027-06-01T19:05:00.000Z')
      })
    ).rejects.toThrow(ConflictError);

    const refreshedEvent = await eventRepo.findById(event.id);
    expect(refreshedEvent?.seatsAvailable).toBe(7);
    const list = await bookingRepo.listByUser(ownerId);
    expect(list[0]?.status).toBe('confirmed');

    await pool.query('DELETE FROM bookings WHERE event_id = $1', [event.id]);
    await pool.query('DELETE FROM events WHERE id = $1', [event.id]);
    await pool.query('DELETE FROM users WHERE id IN ($1, $2)', [ownerId, otherUserId]);
  });
});
