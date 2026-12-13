import type { IAuthGateway } from '../domain/authGateway.js';
import { ConflictError } from '../domain/errors.js';
import type { LoginInput, RegisterInput } from '../domain/validators.js';
import type { IUserRepository } from '../repositories/userRepository.js';
import type { AuthResponse } from '../types/domain.js';

/**
 * Coordinates user registration and login across Supabase Auth and local PostgreSQL profiles.
 */
export class AuthService {
  constructor(
    private readonly authGateway: IAuthGateway,
    private readonly userRepository: IUserRepository
  ) {}

  async register(input: RegisterInput): Promise<AuthResponse> {
    const existing = await this.userRepository.findByEmail(input.email);
    if (existing) {
      throw new ConflictError('An account with this email already exists');
    }

    const authResult = await this.authGateway.registerUser({
      name: input.name,
      email: input.email,
      password: input.password
    });

    try {
      const user = await this.userRepository.create({
        id: authResult.authUserId,
        name: authResult.name,
        email: authResult.email,
        role: 'user',
        ...(authResult.passwordHash !== undefined ? { passwordHash: authResult.passwordHash } : {})
      });

      return {
        user,
        token: authResult.token
      };
    } catch (error) {
      await this.authGateway.deleteAuthUser(authResult.authUserId);
      throw error;
    }
  }

  async login(input: LoginInput): Promise<AuthResponse> {
    const authResult = await this.authGateway.loginUser(input);
    const user = await this.userRepository.upsertFromAuth({
      id: authResult.authUserId,
      name: authResult.name,
      email: authResult.email,
      role: authResult.role
    });

    return {
      user,
      token: authResult.token
    };
  }
}
