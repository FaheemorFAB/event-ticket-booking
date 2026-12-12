import type { Pool } from 'pg';
import type { Express } from 'express';
import { createApp } from './app.js';
import { checkDatabaseHealth, createDatabasePool } from './config/database.js';
import type { AppEnv } from './config/env.js';
import { createSupabaseClients } from './config/supabase.js';
import type { IAuthGateway } from './domain/authGateway.js';
import { createAuthMiddleware } from './middleware/authMiddleware.js';
import { PostgresBookingRepository } from './repositories/bookingRepository.js';
import { PostgresEventRepository } from './repositories/eventRepository.js';
import { PostgresUserRepository } from './repositories/userRepository.js';
import { AuthService } from './services/authService.js';
import { BookingService } from './services/bookingService.js';
import { EventService } from './services/eventService.js';
import { SupabaseAuthGateway } from './services/supabaseAuthGateway.js';
import { SupabaseJwtVerifier } from './services/supabaseJwtVerifier.js';

export interface CorsOriginInputs {
  configuredOrigin: string;
  siteUrl?: string;
  deployPrimeUrl?: string;
}

export interface ConfiguredRuntime {
  app: Express;
  pool: Pool;
}

/**
 * Merges configured CORS_ORIGIN entries with Netlify deploy URLs so both production
 * domains and Deploy Previews share a consistent, deduplicated origin allow-list.
 */
export function composeCorsOrigin({
  configuredOrigin,
  siteUrl,
  deployPrimeUrl
}: CorsOriginInputs): string {
  const origins = configuredOrigin
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);

  for (const candidate of [siteUrl, deployPrimeUrl]) {
    if (candidate && candidate.trim().length > 0) {
      const normalized = candidate.trim().replace(/\/+$/, '');
      if (!origins.includes(normalized)) {
        origins.push(normalized);
      }
    }
  }

  return origins.join(',');
}

/**
 * Instantiates the Express application, database pool, repositories, Supabase Auth gateway,
 * and middleware stack cleanly for either standalone Node servers or serverless handlers.
 */
export function createConfiguredApp(
  env: Pick<
    AppEnv,
    | 'DATABASE_URL'
    | 'DATABASE_SSL'
    | 'CORS_ORIGIN'
    | 'SUPABASE_URL'
    | 'SUPABASE_ANON_KEY'
    | 'SUPABASE_SERVICE_ROLE_KEY'
    | 'SUPABASE_JWT_SECRET'
    | 'NODE_ENV'
    | 'PORT'
  >,
  options: { pool?: Pool } = {}
): ConfiguredRuntime {
  const pool = options.pool ?? createDatabasePool(env.DATABASE_URL, env.DATABASE_SSL);
  const userRepository = new PostgresUserRepository(pool);
  const eventRepository = new PostgresEventRepository(pool);
  const bookingRepository = new PostgresBookingRepository(pool);

  const lazyAuthGateway: IAuthGateway = {
    registerUser(input) {
      const { anonClient, adminClient } = createSupabaseClients(env);
      return new SupabaseAuthGateway(anonClient, adminClient).registerUser(input);
    },
    loginUser(input) {
      const { anonClient, adminClient } = createSupabaseClients(env);
      return new SupabaseAuthGateway(anonClient, adminClient).loginUser(input);
    },
    deleteAuthUser(authUserId) {
      const { anonClient, adminClient } = createSupabaseClients(env);
      return new SupabaseAuthGateway(anonClient, adminClient).deleteAuthUser(authUserId);
    }
  };

  const tokenVerifier = new SupabaseJwtVerifier({
    supabaseUrl: env.SUPABASE_URL,
    jwtSecret: env.SUPABASE_JWT_SECRET
  });

  const authService = new AuthService(lazyAuthGateway, userRepository);
  const eventService = new EventService(eventRepository);
  const bookingService = new BookingService(bookingRepository);
  const requireAuth = createAuthMiddleware({ tokenVerifier, userRepository });

  const app = createApp({
    checkDatabaseHealth: () => checkDatabaseHealth(pool),
    corsOrigin: env.CORS_ORIGIN,
    authService,
    eventService,
    bookingService,
    requireAuth
  });

  return { app, pool };
}
