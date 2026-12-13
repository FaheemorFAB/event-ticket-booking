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
import { LOCAL_JWT_ISSUER, LocalAuthGateway } from './services/localAuthGateway.js';
import { SupabaseAuthGateway } from './services/supabaseAuthGateway.js';
import { SupabaseJwtVerifier } from './services/supabaseJwtVerifier.js';

const DEV_LOCAL_JWT_FALLBACK = 'stagepass-local-dev-jwt-secret-min-32-chars';

export function hasSupabaseAuthConfig(
  env: Pick<AppEnv, 'SUPABASE_URL' | 'SUPABASE_ANON_KEY' | 'SUPABASE_SERVICE_ROLE_KEY'>
): boolean {
  return Boolean(
    env.SUPABASE_URL?.trim() &&
      env.SUPABASE_ANON_KEY?.trim() &&
      env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  );
}

export function resolveLocalJwtSecret(
  env: Pick<AppEnv, 'NODE_ENV' | 'JWT_SECRET' | 'SUPABASE_JWT_SECRET'>
): string {
  const configured = env.JWT_SECRET?.trim() || env.SUPABASE_JWT_SECRET?.trim();
  if (configured) {
    return configured;
  }
  if (env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be set in production when Supabase Auth is not configured');
  }
  return DEV_LOCAL_JWT_FALLBACK;
}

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
    | 'JWT_SECRET'
    | 'NODE_ENV'
    | 'PORT'
  >,
  options: { pool?: Pool } = {}
): ConfiguredRuntime {
  const pool = options.pool ?? createDatabasePool(env.DATABASE_URL, env.DATABASE_SSL);
  const userRepository = new PostgresUserRepository(pool);
  const eventRepository = new PostgresEventRepository(pool);
  const bookingRepository = new PostgresBookingRepository(pool);

  const useSupabase = hasSupabaseAuthConfig(env);

  const authGateway: IAuthGateway = useSupabase
    ? {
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
      }
    : new LocalAuthGateway(userRepository, resolveLocalJwtSecret(env));

  const tokenVerifier = useSupabase
    ? new SupabaseJwtVerifier({
        supabaseUrl: env.SUPABASE_URL,
        jwtSecret: env.SUPABASE_JWT_SECRET
      })
    : new SupabaseJwtVerifier({
        issuer: LOCAL_JWT_ISSUER,
        jwtSecret: resolveLocalJwtSecret(env)
      });

  const authService = new AuthService(authGateway, userRepository);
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
