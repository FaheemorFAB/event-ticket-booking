import type { LoginInput, RegisterInput } from './validators.js';
import type { UserRole } from '../types/domain.js';

export interface AuthGatewayResult {
  authUserId: string;
  name: string;
  email: string;
  role: UserRole;
  token: string;
  passwordHash?: string;
}

export interface VerifiedTokenClaims {
  sub: string;
  email?: string;
  role: UserRole;
}

export interface IAuthGateway {
  registerUser(input: RegisterInput): Promise<AuthGatewayResult>;
  loginUser(input: LoginInput): Promise<AuthGatewayResult>;
  deleteAuthUser(authUserId: string): Promise<void>;
}

export interface ITokenVerifier {
  verify(token: string): Promise<VerifiedTokenClaims>;
}
