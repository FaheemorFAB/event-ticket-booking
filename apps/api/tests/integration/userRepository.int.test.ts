import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Pool } from 'pg';
import { createDatabasePool } from '../../src/config/database.js';
import { runMigrations } from '../../src/db/migrate.js';
import { PostgresUserRepository } from '../../src/repositories/userRepository.js';

const testDbUrl = process.env.TEST_DATABASE_URL;

describe.runIf(Boolean(testDbUrl))('PostgresUserRepository Integration', () => {
  let pool: Pool;
  let repo: PostgresUserRepository;

  beforeAll(async () => {
    pool = createDatabasePool(testDbUrl!, false);
    const client = await pool.connect();
    try {
      await runMigrations(client);
    } finally {
      client.release();
    }
    repo = new PostgresUserRepository(pool);
  });

  afterAll(async () => {
    await pool.end();
  });

  it('persists user and enforces case-insensitive email uniqueness in PostgreSQL', async () => {
    const id = randomUUID();
    const email = `integration-${id}@stagepass.test`;

    const created = await repo.create({
      id,
      name: 'Integration User',
      email: email.toUpperCase(),
      role: 'user'
    });

    expect(created.email).toBe(email);
    const found = await repo.findByEmail(`  ${email.toUpperCase()} `);
    expect(found?.id).toBe(id);

    await expect(
      repo.create({ id: randomUUID(), name: 'Dup', email, role: 'user' })
    ).rejects.toThrow();

    await pool.query('DELETE FROM users WHERE id = $1', [id]);
  });
});
