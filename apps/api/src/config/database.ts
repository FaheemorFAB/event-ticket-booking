import { Pool, type PoolClient } from 'pg';

/**
 * Creates a PostgreSQL connection pool configured for local Postgres or Supabase SSL.
 */
export function createDatabasePool(connectionString: string, useSsl = false): Pool {
  return new Pool({
    connectionString,
    ssl: useSsl ? { rejectUnauthorized: false } : undefined,
    max: 15,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000
  });
}

/**
 * Verifies database reachability with a lightweight connectivity query.
 */
export async function checkDatabaseHealth(pool: Pool): Promise<boolean> {
  try {
    await pool.query('SELECT 1');
    return true;
  } catch {
    return false;
  }
}

/**
 * Executes a callback within an explicit ACID PostgreSQL transaction.
 */
export async function withTransaction<T>(
  pool: Pool,
  work: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
