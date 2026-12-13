import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDatabasePool, withTransaction } from '../config/database.js';
import { loadEnv, type AppEnv } from '../config/env.js';
import { createSupabaseClients } from '../config/supabase.js';
import { hashPassword } from '../domain/password.js';
import { hasSupabaseAuthConfig } from '../runtime.js';

interface SeedEventInput {
  eventCode: string;
  name: string;
  venue: string;
  category: 'concert' | 'conference' | 'sports' | 'theatre';
  daysFromNow: number;
  ticketPriceCents: number;
  seatsAvailable: number;
}

const SAMPLE_EVENTS: SeedEventInput[] = [
  {
    eventCode: 'CON-2027-01',
    name: 'Midnight Neon Symphony',
    venue: 'Royal Opera Dome, Mumbai',
    category: 'concert',
    daysFromNow: 18,
    ticketPriceCents: 7500,
    seatsAvailable: 240
  },
  {
    eventCode: 'CNF-2027-02',
    name: 'Craftsmanship & Systems Summit',
    venue: 'Grand Convention Hall, Bengaluru',
    category: 'conference',
    daysFromNow: 28,
    ticketPriceCents: 12000,
    seatsAvailable: 180
  },
  {
    eventCode: 'SPT-2027-03',
    name: 'Premier Night T20 Final',
    venue: 'Narendra Modi Stadium, Ahmedabad',
    category: 'sports',
    daysFromNow: 35,
    ticketPriceCents: 9500,
    seatsAvailable: 500
  },
  {
    eventCode: 'THT-2027-04',
    name: 'The Crimson Stage Revue',
    venue: 'Prithvi Pavilion, Mumbai',
    category: 'theatre',
    daysFromNow: 42,
    ticketPriceCents: 4999,
    seatsAvailable: 95
  }
];

async function ensureSupabaseOrLocalUser(
  env: AppEnv,
  input: { name: string; email: string; password: string; role: 'admin' | 'user' }
): Promise<{
  id: string;
  email: string;
  name: string;
  role: 'admin' | 'user';
  passwordHash: string | null;
}> {
  const normalizedEmail = input.email.trim().toLowerCase();

  if (hasSupabaseAuthConfig(env)) {
    const { adminClient } = createSupabaseClients(env);
    const listResult = await adminClient.auth.admin.listUsers({ page: 1, perPage: 200 });
    if (listResult.error) {
      throw new Error(`Failed listing Supabase users: ${listResult.error.message}`);
    }

    const existing = listResult.data.users.find(
      (user) => user.email?.toLowerCase() === normalizedEmail
    );

    if (existing) {
      await adminClient.auth.admin.updateUserById(existing.id, {
        password: input.password,
        user_metadata: { name: input.name },
        app_metadata: { role: input.role }
      });
      return {
        id: existing.id,
        email: normalizedEmail,
        name: input.name,
        role: input.role,
        passwordHash: null
      };
    }

    const created = await adminClient.auth.admin.createUser({
      email: normalizedEmail,
      password: input.password,
      email_confirm: true,
      user_metadata: { name: input.name },
      app_metadata: { role: input.role }
    });

    if (created.error || !created.data.user) {
      throw new Error(`Failed creating Supabase seed user ${normalizedEmail}: ${created.error?.message}`);
    }

    return {
      id: created.data.user.id,
      email: normalizedEmail,
      name: input.name,
      role: input.role,
      passwordHash: null
    };
  }

  return {
    id: randomUUID(),
    email: normalizedEmail,
    name: input.name,
    role: input.role,
    passwordHash: hashPassword(input.password)
  };
}

/**
 * Idempotently seeds initial admin/customer profiles and curated upcoming events.
 */
export async function runSeed(env: AppEnv): Promise<void> {
  const pool = createDatabasePool(env.DATABASE_URL, env.DATABASE_SSL);

  const adminUser = await ensureSupabaseOrLocalUser(env, {
    name: env.SEED_ADMIN_NAME ?? 'StagePass Admin',
    email: env.SEED_ADMIN_EMAIL ?? 'admin@stagepass.local',
    password: env.SEED_ADMIN_PASSWORD ?? 'ChangeMeAdmin123!',
    role: 'admin'
  });

  const patronUser = await ensureSupabaseOrLocalUser(env, {
    name: env.SEED_USER_NAME ?? 'Demo Patron',
    email: env.SEED_USER_EMAIL ?? 'patron@stagepass.local',
    password: env.SEED_USER_PASSWORD ?? 'ChangeMePatron123!',
    role: 'user'
  });

  try {
    await withTransaction(pool, async (client) => {
      for (const user of [adminUser, patronUser]) {
        await client.query(
          `INSERT INTO users (id, name, email, role, password_hash)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (LOWER(TRIM(email)))
           DO UPDATE SET name = EXCLUDED.name,
                         role = EXCLUDED.role,
                         password_hash = COALESCE(EXCLUDED.password_hash, users.password_hash),
                         updated_at = NOW();`,
          [user.id, user.name, user.email, user.role, user.passwordHash]
        );
      }

      for (const item of SAMPLE_EVENTS) {
        const eventDate = new Date(Date.now() + item.daysFromNow * 24 * 60 * 60 * 1000).toISOString();
        await client.query(
          `INSERT INTO events (event_code, name, venue, category, date_time, ticket_price_cents, seats_available)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (LOWER(TRIM(event_code))) DO NOTHING;`,
          [
            item.eventCode,
            item.name,
            item.venue,
            item.category,
            eventDate,
            item.ticketPriceCents,
            item.seatsAvailable
          ]
        );
      }
    });

    console.log('Seed completed cleanly for users and upcoming events.');
  } finally {
    await pool.end();
  }
}

const isEntrypoint = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntrypoint) {
  runSeed(loadEnv()).catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  });
}
