import { describe, expect, it } from 'vitest';
import { loginSchema, registerSchema } from '../../src/domain/validators.js';

describe('Auth Boundary Validators', () => {
  it('normalizes email and name on register and strips privilege escalation fields', () => {
    const parsed = registerSchema.parse({
      name: '  Ada Lovelace  ',
      email: '  ADA@Example.COM ',
      password: 'StrongPassword123!',
      role: 'admin'
    });

    expect(parsed).toEqual({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      password: 'StrongPassword123!'
    });
    expect('role' in parsed).toBe(false);
  });

  it('rejects weak passwords, blank names, and invalid emails on register', () => {
    expect(
      registerSchema.safeParse({ name: '   ', email: 'ada@example.com', password: 'StrongPassword123!' }).success
    ).toBe(false);

    expect(
      registerSchema.safeParse({ name: 'Ada', email: 'not-an-email', password: 'StrongPassword123!' }).success
    ).toBe(false);

    expect(
      registerSchema.safeParse({ name: 'Ada', email: 'ada@example.com', password: 'short' }).success
    ).toBe(false);
  });

  it('normalizes email and validates password presence on login', () => {
    const parsed = loginSchema.parse({
      email: '  USER@Example.COM ',
      password: 'AnyPassword1!'
    });

    expect(parsed).toEqual({
      email: 'user@example.com',
      password: 'AnyPassword1!'
    });

    expect(loginSchema.safeParse({ email: 'bad', password: '123' }).success).toBe(false);
    expect(loginSchema.safeParse({ email: 'user@example.com', password: '' }).success).toBe(false);
  });
});
