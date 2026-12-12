import type { Pool } from 'pg';
import type { UserProfile, UserRole } from '../types/domain.js';

export interface CreateUserRecord {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface IUserRepository {
  findById(id: string): Promise<UserProfile | null>;
  findByEmail(email: string): Promise<UserProfile | null>;
  create(input: CreateUserRecord): Promise<UserProfile>;
  upsertFromAuth(input: CreateUserRecord): Promise<UserProfile>;
}

interface UserRow {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  created_at: Date | string;
  updated_at: Date | string;
}

function mapUserRow(row: UserRow): UserProfile {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString()
  };
}

/**
 * PostgreSQL repository managing public.users profiles synchronized with Supabase Auth.
 */
export class PostgresUserRepository implements IUserRepository {
  constructor(private readonly pool: Pool) {}

  async findById(id: string): Promise<UserProfile | null> {
    const result = await this.pool.query<UserRow>(
      `SELECT id, name, email, role, created_at, updated_at
       FROM users
       WHERE id = $1`,
      [id]
    );
    const row = result.rows[0];
    return row ? mapUserRow(row) : null;
  }

  async findByEmail(email: string): Promise<UserProfile | null> {
    const normalized = email.trim().toLowerCase();
    const result = await this.pool.query<UserRow>(
      `SELECT id, name, email, role, created_at, updated_at
       FROM users
       WHERE LOWER(TRIM(email)) = $1`,
      [normalized]
    );
    const row = result.rows[0];
    return row ? mapUserRow(row) : null;
  }

  async create(input: CreateUserRecord): Promise<UserProfile> {
    const normalized = input.email.trim().toLowerCase();
    const result = await this.pool.query<UserRow>(
      `INSERT INTO users (id, name, email, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, email, role, created_at, updated_at`,
      [input.id, input.name.trim(), normalized, input.role]
    );
    return mapUserRow(result.rows[0]!);
  }

  async upsertFromAuth(input: CreateUserRecord): Promise<UserProfile> {
    const normalized = input.email.trim().toLowerCase();
    const result = await this.pool.query<UserRow>(
      `INSERT INTO users (id, name, email, role)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (id) DO UPDATE
         SET email = EXCLUDED.email,
             name = COALESCE(NULLIF(users.name, ''), EXCLUDED.name),
             updated_at = NOW()
       RETURNING id, name, email, role, created_at, updated_at`,
      [input.id, input.name.trim(), normalized, input.role]
    );
    return mapUserRow(result.rows[0]!);
  }
}
