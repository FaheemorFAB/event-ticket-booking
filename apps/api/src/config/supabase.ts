import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { AppEnv } from './env.js';
import { ServiceUnavailableError } from '../domain/errors.js';

export interface SupabaseClients {
  anonClient: SupabaseClient;
  adminClient: SupabaseClient;
}

/**
 * Creates Supabase anon and service-role clients for server-side authentication flows.
 * The service-role key must remain strictly on the backend API server.
 */
export function createSupabaseClients(env: Pick<
  AppEnv,
  'SUPABASE_URL' | 'SUPABASE_ANON_KEY' | 'SUPABASE_SERVICE_ROLE_KEY'
>): SupabaseClients {
  if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new ServiceUnavailableError(
      'Supabase Auth is not configured. Set SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY.'
    );
  }

  const clientOptions = {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false
    }
  };

  return {
    anonClient: createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, clientOptions),
    adminClient: createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, clientOptions)
  };
}
