import {
  createLocalJWKSet,
  createRemoteJWKSet,
  decodeProtectedHeader,
  jwtVerify,
  type JSONWebKeySet,
  type JWTVerifyGetKey
} from 'jose';
import type { ITokenVerifier, VerifiedTokenClaims } from '../domain/authGateway.js';
import { UnauthorizedError } from '../domain/errors.js';

export interface SupabaseJwtVerifierOptions {
  supabaseUrl?: string;
  jwtSecret?: string;
  issuer?: string;
  localJwks?: JSONWebKeySet;
}

/**
 * Verifies Bearer JWT tokens issued by either Supabase Auth (JWKS / HS256) or
 * the zero-setup local PostgreSQL + jose HS256 gateway, enforcing issuer and subject claims.
 */
export class SupabaseJwtVerifier implements ITokenVerifier {
  private readonly expectedIssuer?: string;
  private readonly secretKey?: Uint8Array;
  private readonly jwksResolver?: JWTVerifyGetKey;

  constructor(options: SupabaseJwtVerifierOptions) {
    if (options.issuer) {
      this.expectedIssuer = options.issuer;
    } else if (options.supabaseUrl) {
      this.expectedIssuer = `${options.supabaseUrl.replace(/\/+$/, '')}/auth/v1`;
    }

    if (options.jwtSecret) {
      this.secretKey = new TextEncoder().encode(options.jwtSecret);
    }

    if (options.localJwks) {
      this.jwksResolver = createLocalJWKSet(options.localJwks);
    } else if (options.supabaseUrl) {
      const jwksUrl = new URL(`${options.supabaseUrl.replace(/\/+$/, '')}/auth/v1/.well-known/jwks.json`);
      this.jwksResolver = createRemoteJWKSet(jwksUrl);
    }
  }

  async verify(token: string): Promise<VerifiedTokenClaims> {
    if (!token || token.trim().length === 0) {
      throw new UnauthorizedError('Missing authentication token');
    }

    try {
      const header = decodeProtectedHeader(token);
      const isSymmetric = typeof header.alg === 'string' && header.alg.startsWith('HS');
      const verifyOptions = this.expectedIssuer ? { issuer: this.expectedIssuer } : {};

      const verified = isSymmetric
        ? await this.verifySymmetric(token, verifyOptions)
        : await this.verifyAsymmetric(token, verifyOptions);

      const { payload } = verified;
      if (typeof payload.sub !== 'string' || payload.sub.trim().length === 0) {
        throw new UnauthorizedError('Token missing subject claim');
      }

      const appMeta =
        typeof payload.app_metadata === 'object' && payload.app_metadata !== null
          ? (payload.app_metadata as Record<string, unknown>)
          : undefined;

      return {
        sub: payload.sub,
        email: typeof payload.email === 'string' ? payload.email : undefined,
        role: appMeta?.role === 'admin' ? 'admin' : 'user'
      };
    } catch (error) {
      if (error instanceof UnauthorizedError) {
        throw error;
      }
      throw new UnauthorizedError('Invalid or expired authentication token');
    }
  }

  private async verifySymmetric(token: string, verifyOptions: { issuer?: string }) {
    if (!this.secretKey) {
      throw new UnauthorizedError('HS256 verification secret is not configured');
    }
    return jwtVerify(token, this.secretKey, verifyOptions);
  }

  private async verifyAsymmetric(token: string, verifyOptions: { issuer?: string }) {
    if (!this.jwksResolver) {
      throw new UnauthorizedError('JWKS verifier is not configured');
    }
    return jwtVerify(token, this.jwksResolver, verifyOptions);
  }
}
