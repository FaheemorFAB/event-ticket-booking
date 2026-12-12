import { describe, expect, it, vi } from 'vitest';
import type { Pool } from 'pg';
import { PostgresUserRepository } from '../../src/repositories/userRepository.js';

describe('PostgresUserRepository', () => {
  const now = new Date('2026-12-12T10:00:00.000Z');
  const sampleRow = {
    id: 'uuid-1',
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    role: 'user' as const,
    created_at: now,
    updated_at: now
  };

  it('queries by id and case-insensitive trimmed email cleanly', async () => {
    const query = vi
      .fn()
      .mockResolvedValueOnce({ rows: [sampleRow] })
      .mockResolvedValueOnce({ rows: [] });
    const repo = new PostgresUserRepository({ query } as unknown as Pool);

    const found = await repo.findById('uuid-1');
    expect(found).toEqual({
      id: 'uuid-1',
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      role: 'user',
      createdAt: '2026-12-12T10:00:00.000Z',
      updatedAt: '2026-12-12T10:00:00.000Z'
    });

    const missing = await repo.findByEmail('  MISSING@Example.com ');
    expect(missing).toBeNull();
    expect(query).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('LOWER(TRIM(email))'),
      ['missing@example.com']
    );
  });

  it('creates and upserts normalized user rows', async () => {
    const query = vi.fn().mockResolvedValue({ rows: [sampleRow] });
    const repo = new PostgresUserRepository({ query } as unknown as Pool);

    await repo.create({ id: 'uuid-1', name: ' Ada Lovelace ', email: 'ADA@Example.COM', role: 'user' });
    expect(query).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining('INSERT INTO users'),
      ['uuid-1', 'Ada Lovelace', 'ada@example.com', 'user']
    );

    await repo.upsertFromAuth({
      id: 'uuid-1',
      name: 'Ada Lovelace',
      email: 'ADA@Example.COM',
      role: 'admin'
    });
    expect(query).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('ON CONFLICT (id) DO UPDATE'),
      ['uuid-1', 'Ada Lovelace', 'ada@example.com', 'admin']
    );
  });
});
