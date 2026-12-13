import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { listMigrationFiles, runMigrations, type QueryableClient } from '../../src/db/migrate.js';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.resolve(currentDir, '../../src/db/migrations');

describe('Database Migrations & Schema Integrity', () => {
  it('lists ordered SQL migration files including initial schema, RLS policies, and local auth credentials', async () => {
    const files = await listMigrationFiles(migrationsDir);
    expect(files).toEqual([
      '001_initial_schema.sql',
      '002_rls_policies.sql',
      '003_local_auth_credentials.sql'
    ]);

    const schemaSql = readFileSync(path.join(migrationsDir, '001_initial_schema.sql'), 'utf8');
    expect(schemaSql).toMatch(/CREATE TABLE IF NOT EXISTS users/i);
    expect(schemaSql).toMatch(/CREATE TABLE IF NOT EXISTS events/i);
    expect(schemaSql).toMatch(/CREATE TABLE IF NOT EXISTS bookings/i);
    expect(schemaSql).toMatch(/CHECK\s*\(\s*ticket_price_cents\s*>=\s*0\s*\)/i);
    expect(schemaSql).toMatch(/CHECK\s*\(\s*seats_available\s*>=\s*0\s*\)/i);
    expect(schemaSql).toMatch(/CHECK\s*\(\s*tickets\s*>=\s*1\s*\)/i);
    expect(schemaSql).toMatch(/LOWER\(TRIM\(event_code\)\)/i);

    const rlsSql = readFileSync(path.join(migrationsDir, '002_rls_policies.sql'), 'utf8');
    expect(rlsSql).toMatch(/ALTER TABLE users ENABLE ROW LEVEL SECURITY/i);
    expect(rlsSql).toMatch(/ALTER TABLE events ENABLE ROW LEVEL SECURITY/i);
    expect(rlsSql).toMatch(/ALTER TABLE bookings ENABLE ROW LEVEL SECURITY/i);

    const localAuthSql = readFileSync(
      path.join(migrationsDir, '003_local_auth_credentials.sql'),
      'utf8'
    );
    expect(localAuthSql).toMatch(/ALTER TABLE users\s+ADD COLUMN IF NOT EXISTS password_hash TEXT/i);
  });

  it('applies only unapplied migrations inside transactions and skips already applied ones', async () => {
    const queries: string[] = [];
    const client: QueryableClient = {
      query: vi.fn(async (sql: string) => {
        queries.push(sql);
        if (sql.includes('SELECT version FROM schema_migrations')) {
          return { rows: [{ version: '001_initial_schema.sql' }] };
        }
        return { rows: [] };
      })
    };

    const applied = await runMigrations(client, migrationsDir);

    expect(applied).toEqual(['002_rls_policies.sql', '003_local_auth_credentials.sql']);
    expect(queries.some((q) => q.includes('BEGIN'))).toBe(true);
    expect(queries.some((q) => q.includes('COMMIT'))).toBe(true);
    expect(queries.some((q) => q.includes('INSERT INTO schema_migrations'))).toBe(true);
  });

  it('rolls back transaction if a migration fails', async () => {
    const queries: string[] = [];
    const client: QueryableClient = {
      query: vi.fn(async (sql: string) => {
        queries.push(sql);
        if (sql.includes('SELECT version FROM schema_migrations')) {
          return { rows: [] };
        }
        if (sql.includes('CREATE TABLE IF NOT EXISTS users')) {
          throw new Error('SQL syntax boom');
        }
        return { rows: [] };
      })
    };

    await expect(runMigrations(client, migrationsDir)).rejects.toThrow('SQL syntax boom');
    expect(queries.some((q) => q.includes('ROLLBACK'))).toBe(true);
  });
});
