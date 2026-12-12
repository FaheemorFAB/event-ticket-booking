import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Pool } from 'pg';
import { createDatabasePool } from '../../src/config/database.js';
import { runMigrations } from '../../src/db/migrate.js';
import { PostgresEventRepository } from '../../src/repositories/eventRepository.js';

const testDbUrl = process.env.TEST_DATABASE_URL;

describe.runIf(Boolean(testDbUrl))('PostgresEventRepository Integration', () => {
  let pool: Pool;
  let repo: PostgresEventRepository;

  beforeAll(async () => {
    pool = createDatabasePool(testDbUrl!, false);
    const client = await pool.connect();
    try {
      await runMigrations(client);
    } finally {
      client.release();
    }
    repo = new PostgresEventRepository(pool);
  });

  afterAll(async () => {
    await pool.end();
  });

  it('creates, searches, adds seats atomically, enforces unique event_code, and deletes event in PostgreSQL', async () => {
    const code = `INT-${Date.now()}`;
    const created = await repo.create({
      eventCode: code,
      name: 'Postgres Live Concert',
      venue: 'Central Stage',
      category: 'concert',
      dateTime: '2028-01-15T20:00:00.000Z',
      ticketPriceCents: 6500,
      seatsAvailable: 40
    });

    expect(created.eventCode).toBe(code);
    expect(created.ticketPrice).toBe(65);

    await expect(
      repo.create({
        eventCode: code.toLowerCase(),
        name: 'Dup',
        venue: 'V',
        category: 'concert',
        dateTime: '2028-01-16T20:00:00.000Z',
        ticketPriceCents: 1000,
        seatsAvailable: 5
      })
    ).rejects.toThrow();

    const search = await repo.search({ name: 'Postgres Live', minPrice: 50, maxPrice: 80 });
    expect(search.events.some((e) => e.id === created.id)).toBe(true);

    const added = await repo.addSeats(created.id, 25);
    expect(added?.seatsAvailable).toBe(65);

    const deleted = await repo.delete(created.id);
    expect(deleted).toBe(true);
  });
});
