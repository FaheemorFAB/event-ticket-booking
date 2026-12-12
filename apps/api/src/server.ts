import { createApp } from './app.js';
import { checkDatabaseHealth, createDatabasePool } from './config/database.js';
import { loadEnv } from './config/env.js';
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

const env = loadEnv();
const pool = createDatabasePool(env.DATABASE_URL, env.DATABASE_SSL);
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

const server = app.listen(env.PORT, () => {
  console.log(`StagePass API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
});

async function shutdown(signal: string): Promise<void> {
  console.log(`Received ${signal}, shutting down gracefully...`);
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
