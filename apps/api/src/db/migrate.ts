import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDatabasePool } from '../config/database.js';
import { loadEnv } from '../config/env.js';

export interface QueryableClient {
  query(sql: string, params?: unknown[]): Promise<{ rows: Array<Record<string, unknown>> }>;
}

const currentDir = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_MIGRATIONS_DIR = path.resolve(currentDir, 'migrations');

/**
 * Returns sorted SQL migration filenames in ascending lexical order.
 */
export async function listMigrationFiles(migrationsDir = DEFAULT_MIGRATIONS_DIR): Promise<string[]> {
  const entries = await readdir(migrationsDir, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile() && entry.name.endsWith('.sql'))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b));
}

const MIGRATION_ADVISORY_LOCK_ID = 88421001;

/**
 * Applies any pending SQL migrations idempotently inside per-migration transactions,
 * using a PostgreSQL advisory lock so concurrent migration runners never race on cold DDL.
 */
export async function runMigrations(
  client: QueryableClient,
  migrationsDir = DEFAULT_MIGRATIONS_DIR
): Promise<string[]> {
  await client.query(`SELECT pg_advisory_lock(${MIGRATION_ADVISORY_LOCK_ID});`);
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    const appliedResult = await client.query('SELECT version FROM schema_migrations ORDER BY version ASC;');
    const appliedVersions = new Set(
      appliedResult.rows.map((row) => String(row.version))
    );

    const files = await listMigrationFiles(migrationsDir);
    const newlyApplied: string[] = [];

    for (const file of files) {
      if (appliedVersions.has(file)) {
        continue;
      }

      const sql = await readFile(path.join(migrationsDir, file), 'utf8');
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query('INSERT INTO schema_migrations (version) VALUES ($1);', [file]);
        await client.query('COMMIT');
        newlyApplied.push(file);
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      }
    }

    return newlyApplied;
  } finally {
    await client.query(`SELECT pg_advisory_unlock(${MIGRATION_ADVISORY_LOCK_ID});`).catch(() => {});
  }
}

async function runCli(): Promise<void> {
  const env = loadEnv();
  const pool = createDatabasePool(env.DATABASE_URL, env.DATABASE_SSL);
  const client = await pool.connect();

  try {
    const applied = await runMigrations(client);
    if (applied.length === 0) {
      console.log('Database schema is already up to date.');
    } else {
      console.log(`Applied migrations: ${applied.join(', ')}`);
    }
  } finally {
    client.release();
    await pool.end();
  }
}

const isEntrypoint = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntrypoint) {
  runCli().catch((error) => {
    console.error('Migration failed:', error);
    process.exit(1);
  });
}
