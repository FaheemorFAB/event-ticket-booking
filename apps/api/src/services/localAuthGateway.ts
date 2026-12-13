import { randomUUID } from 'node:crypto';
import { SignJWT } from 'jose';
import type { AuthGatewayResult, IAuthGateway } from '../domain/authGateway.js';
import { UnauthorizedError } from '../domain/errors.js';
import { hashPassword, verifyPassword } from '../domain/password.js';
import type { LoginInput, RegisterInput } from '../domain/validators.js';
import type { UserRole } from '../types/domain.js';

export const LOCAL_JWT_ISSUER = 'stagepass-local-auth';

export interface StoredAuthCredentials {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  passwordHash: string | null;
}

export interface ILocalCredentialStore {
  findCredentialsByEmail(email: string): Promise<StoredAuthCredentials | null>;
}

/**
 * Local PostgreSQL + jose HS256 auth gateway used automatically when Supabase Auth env vars
 * are omitted, letting reviewers run registration, login, and RBAC with only PostgreSQL.
 */
export class LocalAuthGateway implements IAuthGateway {
  private readonly secretKey: Uint8Array;

  constructor(
    private readonly credentialStore: ILocalCredentialStore,
    jwtSecret: string
  ) {
    this.secretKey = new TextEncoder().encode(jwtSecret);
  }

  private async signAccessToken(user: {
    id: string;
    email: string;
    role: UserRole;
  }): Promise<string> {
    return new SignJWT({
      email: user.email,
      app_metadata: { role: user.role }
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(user.id)
      .setIssuer(LOCAL_JWT_ISSUER)
      .setAudience('authenticated')
      .setIssuedAt()
      .setExpirationTime('7d')
      .sign(this.secretKey);
  }

  async registerUser(input: RegisterInput): Promise<AuthGatewayResult> {
    const authUserId = randomUUID();
    const email = input.email.trim().toLowerCase();
    const name = input.name.trim();
    const passwordHash = hashPassword(input.password);
    const token = await this.signAccessToken({ id: authUserId, email, role: 'user' });

    return {
      authUserId,
      name,
      email,
      role: 'user',
      token,
      passwordHash
    };
  }

  async loginUser(input: LoginInput): Promise<AuthGatewayResult> {
    const creds = await this.credentialStore.findCredentialsByEmail(input.email);
    if (!creds || !creds.passwordHash || !verifyPassword(input.password, creds.passwordHash)) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const token = await this.signAccessToken({
      id: creds.id,
      email: creds.email,
      role: creds.role
    });

    return {
      authUserId: creds.id,
      name: creds.name,
      email: creds.email,
      role: creds.role,
      token
    };
  }

  async deleteAuthUser(): Promise<void> {
    // Local mode stores credentials on the same PostgreSQL users row, so failed writes roll back cleanly.
  }
}
