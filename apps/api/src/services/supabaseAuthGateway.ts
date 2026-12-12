import type { SupabaseClient } from '@supabase/supabase-js';
import type { AuthGatewayResult, IAuthGateway } from '../domain/authGateway.js';
import type { LoginInput, RegisterInput } from '../domain/validators.js';
import { AppError, ConflictError, UnauthorizedError } from '../domain/errors.js';
import type { UserRole } from '../types/domain.js';

function resolveRole(appMetadata: Record<string, unknown> | undefined): UserRole {
  return appMetadata?.role === 'admin' ? 'admin' : 'user';
}

/**
 * Supabase Auth gateway handling user registration via Admin API (auto-confirmed email,
 * locked 'user' app_metadata role) and password sign-in returning genuine Supabase JWTs.
 */
export class SupabaseAuthGateway implements IAuthGateway {
  constructor(
    private readonly anonClient: SupabaseClient,
    private readonly adminClient: SupabaseClient
  ) {}

  async registerUser(input: RegisterInput): Promise<AuthGatewayResult> {
    const created = await this.adminClient.auth.admin.createUser({
      email: input.email,
      password: input.password,
      email_confirm: true,
      user_metadata: { name: input.name },
      app_metadata: { role: 'user' }
    });

    if (created.error || !created.data.user) {
      const msg = created.error?.message ?? 'Unable to create account';
      if (/already|exists|registered/i.test(msg) || created.error?.status === 422) {
        throw new ConflictError('An account with this email already exists');
      }
      throw new AppError(msg, created.error?.status ?? 502, 'AUTH_PROVIDER_ERROR');
    }

    const authUser = created.data.user;
    const signIn = await this.anonClient.auth.signInWithPassword({
      email: input.email,
      password: input.password
    });

    if (signIn.error || !signIn.data.session?.access_token) {
      await this.deleteAuthUser(authUser.id);
      throw new AppError(
        signIn.error?.message ?? 'Failed to issue session token after registration',
        502,
        'AUTH_PROVIDER_ERROR'
      );
    }

    return {
      authUserId: authUser.id,
      name: input.name,
      email: input.email,
      role: 'user',
      token: signIn.data.session.access_token
    };
  }

  async loginUser(input: LoginInput): Promise<AuthGatewayResult> {
    const result = await this.anonClient.auth.signInWithPassword({
      email: input.email,
      password: input.password
    });

    if (result.error || !result.data.user || !result.data.session?.access_token) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const { user, session } = result.data;
    const metadataName =
      typeof user.user_metadata?.name === 'string' && user.user_metadata.name.trim().length > 0
        ? user.user_metadata.name.trim()
        : input.email.split('@')[0] ?? 'Patron';

    return {
      authUserId: user.id,
      name: metadataName,
      email: (user.email ?? input.email).toLowerCase(),
      role: resolveRole(user.app_metadata),
      token: session.access_token
    };
  }

  async deleteAuthUser(authUserId: string): Promise<void> {
    try {
      await this.adminClient.auth.admin.deleteUser(authUserId);
    } catch {
      // Best-effort compensating rollback; original error still propagates.
    }
  }
}
