import { describe, expect, it, vi } from 'vitest';
import type { Pool, PoolClient } from 'pg';
import { checkDatabaseHealth, withTransaction } from '../../src/config/database.js';
import { createSupabaseClients } from '../../src/config/supabase.js';
import { ServiceUnavailableError } from '../../src/domain/errors.js';

describe('Database & Supabase Client Helpers', () => {
  it('returns true when database health query succeeds and false when it throws', async () => {
    const okPool = { query: vi.fn().mockResolvedValue({ rows: [{ '?column?': 1 }] }) } as unknown as Pool;
    const badPool = { query: vi.fn().mockRejectedValue(new Error('connection refused')) } as unknown as Pool;

    expect(await checkDatabaseHealth(okPool)).toBe(true);
    expect(await checkDatabaseHealth(badPool)).toBe(false);
  });

  it('commits transaction on success and rolls back on failure while always releasing client', async () => {
    const query = vi.fn().mockResolvedValue({ rows: [] });
    const release = vi.fn();
    const client = { query, release } as unknown as PoolClient;
    const pool = { connect: vi.fn().mockResolvedValue(client) } as unknown as Pool;

    const value = await withTransaction(pool, async () => 'done');
    expect(value).toBe('done');
    expect(query).toHaveBeenNthCalledWith(1, 'BEGIN');
    expect(query).toHaveBeenNthCalledWith(2, 'COMMIT');
    expect(release).toHaveBeenCalledTimes(1);

    query.mockClear();
    release.mockClear();

    await expect(
      withTransaction(pool, async () => {
        throw new Error('domain failure');
      })
    ).rejects.toThrow('domain failure');
    expect(query).toHaveBeenNthCalledWith(1, 'BEGIN');
    expect(query).toHaveBeenNthCalledWith(2, 'ROLLBACK');
    expect(release).toHaveBeenCalledTimes(1);
  });

  it('throws ServiceUnavailableError when Supabase auth env config is incomplete', () => {
    expect(() => createSupabaseClients({})).toThrow(ServiceUnavailableError);
  });

  it('creates anon and admin Supabase clients when valid configuration is supplied', () => {
    const clients = createSupabaseClients({
      SUPABASE_URL: 'https://demo-project.supabase.co',
      SUPABASE_ANON_KEY: 'anon-test-key',
      SUPABASE_SERVICE_ROLE_KEY: 'service-test-key'
    });

    expect(clients.anonClient).toBeDefined();
    expect(clients.adminClient).toBeDefined();
  });
});
