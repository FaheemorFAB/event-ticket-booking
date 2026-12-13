import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Pool } from 'pg';
import { createDatabasePool } from '../../src/config/database.js';
import { runMigrations } from '../../src/db/migrate.js';
import { PostgresEventRepository } from '../../src/repositories/eventRepository.js';
import { PostgresUserRepository } from '../../src/repositories/userRepository.js';
import { PostgresBookingRepository } from '../../src/repositories/bookingRepository.js';

const testDbUrl = process.env.TEST_DATABASE_URL;

describe.runIf(Boolean(testDbUrl))('PostgresEventRepository Integration', () => {
  let pool: Pool;
  let repo: PostgresEventRepository;
  let userRepo: PostgresUserRepository;
  let bookingRepo: PostgresBookingRepository;

  beforeAll(async () => {
    pool = createDatabasePool(testDbUrl!, false);
    const client = await pool.connect();
    try {
      await runMigrations(client);
    } finally {
      client.release();
    }
    repo = new PostgresEventRepository(pool);
    userRepo = new PostgresUserRepository(pool);
    bookingRepo = new PostgresBookingRepository(pool);
  });

  afterAll(async () => {
    await pool.end();
  });

  it('enforces case-insensitive unique event_code across create and update, searches across filters, and protects events with bookings from deletion', async () => {
    const suffix = Date.now();
    const concert = await repo.create({
      eventCode: `CON-INT-${suffix}`,
      name: 'Postgres Live Concert',
      venue: 'Central Stage Mumbai',
      category: 'concert',
      dateTime: '2028-05-15T20:00:00.000Z',
      ticketPriceCents: 6500,
      seatsAvailable: 40
    });

    const summit = await repo.create({
      eventCode: `CNF-INT-${suffix}`,
      name: 'Systems Summit',
      venue: 'Bengaluru Convention Dome',
      category: 'conference',
      dateTime: '2028-09-20T09:00:00.000Z',
      ticketPriceCents: 15000,
      seatsAvailable: 120
    });

    const pastShow = await repo.create({
      eventCode: `PST-INT-${suffix}`,
      name: 'Archived Finale',
      venue: 'Historic Hall',
      category: 'theatre',
      dateTime: '2020-01-10T18:00:00.000Z',
      ticketPriceCents: 3000,
      seatsAvailable: 10
    });

    expect(concert.eventCode).toBe(`CON-INT-${suffix}`);
    expect(concert.ticketPrice).toBe(65);

    // Case-insensitive duplicate event_code rejected on INSERT
    await expect(
      repo.create({
        eventCode: `  con-int-${suffix}  `,
        name: 'Dup',
        venue: 'V',
        category: 'concert',
        dateTime: '2028-06-16T20:00:00.000Z',
        ticketPriceCents: 1000,
        seatsAvailable: 5
      })
    ).rejects.toThrow();

    // Case-insensitive duplicate event_code rejected on UPDATE
    await expect(
      repo.update(summit.id, { eventCode: `con-int-${suffix}` })
    ).rejects.toThrow();

    // Search filters: category + venue + date range + price range
    const filtered = await repo.search({
      venue: 'Bengaluru',
      category: 'conference',
      startDate: '2028-09-01T00:00:00.000Z',
      endDate: '2028-09-30T23:59:59.000Z',
      minPrice: 100,
      maxPrice: 200
    });
    expect(filtered.events.some((e) => e.id === summit.id)).toBe(true);
    expect(filtered.events.some((e) => e.id === concert.id)).toBe(false);

    // Upcoming excludes pastShow unless includePast is true
    const upcomingOnly = await repo.search({ name: 'Archived Finale' });
    expect(upcomingOnly.events).toHaveLength(0);
    const withPast = await repo.search({ name: 'Archived Finale', includePast: true });
    expect(withPast.events.some((e) => e.id === pastShow.id)).toBe(true);

    // Atomic seat replenishment
    const added = await repo.addSeats(concert.id, 25);
    expect(added?.seatsAvailable).toBe(65);

    // Protect events with bookings from deletion (FOREIGN KEY ON DELETE RESTRICT + hasBookings)
    const userId = randomUUID();
    await userRepo.create({
      id: userId,
      name: 'Deletion Guard User',
      email: `delguard-${userId}@stagepass.test`,
      role: 'user'
    });
    await bookingRepo.bookTickets({
      userId,
      eventId: concert.id,
      tickets: 2,
      now: new Date('2027-01-01T00:00:00.000Z')
    });
    expect(await repo.hasBookings(concert.id)).toBe(true);
    await expect(repo.delete(concert.id)).rejects.toThrow();

    // Events without bookings delete cleanly
    expect(await repo.hasBookings(summit.id)).toBe(false);
    expect(await repo.delete(summit.id)).toBe(true);
    expect(await repo.delete(pastShow.id)).toBe(true);

    // Cleanup remaining booking + concert + user
    await pool.query('DELETE FROM bookings WHERE event_id = $1', [concert.id]);
    expect(await repo.delete(concert.id)).toBe(true);
    await pool.query('DELETE FROM users WHERE id = $1', [userId]);
  });
});
