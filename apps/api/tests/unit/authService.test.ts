import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../src/services/authService.js';
import type { IAuthGateway } from '../../src/domain/authGateway.js';
import type { IUserRepository } from '../../src/repositories/userRepository.js';
import { ConflictError, UnauthorizedError } from '../../src/domain/errors.js';

function createFakeUserRepo(): IUserRepository {
  return {
    findById: vi.fn(),
    findByEmail: vi.fn(),
    create: vi.fn(),
    upsertFromAuth: vi.fn()
  };
}

function createFakeAuthGateway(): IAuthGateway {
  return {
    registerUser: vi.fn(),
    loginUser: vi.fn(),
    deleteAuthUser: vi.fn()
  };
}

describe('AuthService', () => {
  it('registers a new customer with forced user role and returns user + token', async () => {
    const userRepo = createFakeUserRepo();
    const authGateway = createFakeAuthGateway();

    vi.mocked(userRepo.findByEmail).mockResolvedValue(null);
    vi.mocked(authGateway.registerUser).mockResolvedValue({
      authUserId: 'uuid-1',
      email: 'patron@example.com',
      name: 'Patron',
      role: 'user',
      token: 'jwt-token-123'
    });
    vi.mocked(userRepo.create).mockResolvedValue({
      id: 'uuid-1',
      name: 'Patron',
      email: 'patron@example.com',
      role: 'user',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });

    const service = new AuthService(authGateway, userRepo);
    const result = await service.register({
      name: 'Patron',
      email: 'patron@example.com',
      password: 'Password123!'
    });

    expect(authGateway.registerUser).toHaveBeenCalledWith({
      name: 'Patron',
      email: 'patron@example.com',
      password: 'Password123!'
    });
    expect(result.user.role).toBe('user');
    expect(result.token).toBe('jwt-token-123');
  });

  it('rejects registration with ConflictError when email already exists in DB', async () => {
    const userRepo = createFakeUserRepo();
    const authGateway = createFakeAuthGateway();

    vi.mocked(userRepo.findByEmail).mockResolvedValue({
      id: 'uuid-existing',
      name: 'Existing',
      email: 'dup@example.com',
      role: 'user',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });

    const service = new AuthService(authGateway, userRepo);
    await expect(
      service.register({ name: 'Dup', email: 'dup@example.com', password: 'Password123!' })
    ).rejects.toThrow(ConflictError);
    expect(authGateway.registerUser).not.toHaveBeenCalled();
  });

  it('compensates by deleting Supabase Auth user if database persistence fails during register', async () => {
    const userRepo = createFakeUserRepo();
    const authGateway = createFakeAuthGateway();

    vi.mocked(userRepo.findByEmail).mockResolvedValue(null);
    vi.mocked(authGateway.registerUser).mockResolvedValue({
      authUserId: 'uuid-orphan',
      email: 'fail@example.com',
      name: 'Fail',
      role: 'user',
      token: 'jwt'
    });
    vi.mocked(userRepo.create).mockRejectedValue(new Error('DB write error'));

    const service = new AuthService(authGateway, userRepo);
    await expect(
      service.register({ name: 'Fail', email: 'fail@example.com', password: 'Password123!' })
    ).rejects.toThrow('DB write error');

    expect(authGateway.deleteAuthUser).toHaveBeenCalledWith('uuid-orphan');
  });

  it('logs in valid user and syncs local user profile from authoritative DB or auth metadata', async () => {
    const userRepo = createFakeUserRepo();
    const authGateway = createFakeAuthGateway();

    vi.mocked(authGateway.loginUser).mockResolvedValue({
      authUserId: 'uuid-admin',
      email: 'admin@example.com',
      name: 'Admin User',
      role: 'admin',
      token: 'admin-jwt'
    });
    vi.mocked(userRepo.upsertFromAuth).mockResolvedValue({
      id: 'uuid-admin',
      name: 'Admin User',
      email: 'admin@example.com',
      role: 'admin',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });

    const service = new AuthService(authGateway, userRepo);
    const result = await service.login({
      email: 'admin@example.com',
      password: 'AdminPassword123!'
    });

    expect(result.user.role).toBe('admin');
    expect(result.token).toBe('admin-jwt');
  });

  it('throws UnauthorizedError when Supabase login fails', async () => {
    const userRepo = createFakeUserRepo();
    const authGateway = createFakeAuthGateway();

    vi.mocked(authGateway.loginUser).mockRejectedValue(new UnauthorizedError('Invalid email or password'));

    const service = new AuthService(authGateway, userRepo);
    await expect(
      service.login({ email: 'bad@example.com', password: 'wrong' })
    ).rejects.toThrow(UnauthorizedError);
  });
});
