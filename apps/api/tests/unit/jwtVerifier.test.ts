import { describe, expect, it } from 'vitest';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { SupabaseJwtVerifier } from '../../src/services/supabaseJwtVerifier.js';
import { UnauthorizedError } from '../../src/domain/errors.js';

const TEST_SECRET = 'super-secret-supabase-jwt-test-key-32-chars';

describe('SupabaseJwtVerifier', () => {
  it('verifies a valid HS256 Supabase JWT and extracts sub, email, and app role', async () => {
    const token = await new SignJWT({
      email: 'patron@stagepass.local',
      app_metadata: { role: 'user' }
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('user-uuid-123')
      .setIssuer('https://demo.supabase.co/auth/v1')
      .setAudience('authenticated')
      .setIssuedAt()
      .setExpirationTime('1h')
      .sign(new TextEncoder().encode(TEST_SECRET));

    const verifier = new SupabaseJwtVerifier({
      supabaseUrl: 'https://demo.supabase.co',
      jwtSecret: TEST_SECRET
    });

    const claims = await verifier.verify(token);
    expect(claims).toEqual({
      sub: 'user-uuid-123',
      email: 'patron@stagepass.local',
      role: 'user'
    });
  });

  it('verifies an asymmetric ES256 token against a JWK set resolver', async () => {
    const { privateKey, publicKey } = await generateKeyPair('ES256');
    const publicJwk = await exportJWK(publicKey);
    publicJwk.kid = 'test-es256-key';
    publicJwk.alg = 'ES256';

    const token = await new SignJWT({
      email: 'admin@stagepass.local',
      app_metadata: { role: 'admin' }
    })
      .setProtectedHeader({ alg: 'ES256', kid: 'test-es256-key' })
      .setSubject('admin-uuid-999')
      .setIssuer('https://demo.supabase.co/auth/v1')
      .setAudience('authenticated')
      .setIssuedAt()
      .setExpirationTime('1h')
      .sign(privateKey);

    const verifier = new SupabaseJwtVerifier({
      supabaseUrl: 'https://demo.supabase.co',
      localJwks: { keys: [publicJwk] }
    });

    const claims = await verifier.verify(token);
    expect(claims).toEqual({
      sub: 'admin-uuid-999',
      email: 'admin@stagepass.local',
      role: 'admin'
    });
  });

  it('rejects expired, tampered, wrong-issuer, and sub-less tokens with UnauthorizedError', async () => {
    const verifier = new SupabaseJwtVerifier({
      supabaseUrl: 'https://demo.supabase.co',
      jwtSecret: TEST_SECRET
    });

    const expired = await new SignJWT({ email: 'a@b.com' })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('u1')
      .setIssuer('https://demo.supabase.co/auth/v1')
      .setExpirationTime('-10s')
      .sign(new TextEncoder().encode(TEST_SECRET));

    await expect(verifier.verify(expired)).rejects.toThrow(UnauthorizedError);

    const wrongSecret = await new SignJWT({ email: 'a@b.com' })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('u1')
      .setIssuer('https://demo.supabase.co/auth/v1')
      .setExpirationTime('1h')
      .sign(new TextEncoder().encode('wrong-secret-key-wrong-secret-key-32'));

    await expect(verifier.verify(wrongSecret)).rejects.toThrow(UnauthorizedError);

    const wrongIssuer = await new SignJWT({ email: 'a@b.com' })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('u1')
      .setIssuer('https://evil.example.com/auth/v1')
      .setExpirationTime('1h')
      .sign(new TextEncoder().encode(TEST_SECRET));

    await expect(verifier.verify(wrongIssuer)).rejects.toThrow(UnauthorizedError);

    const noSub = await new SignJWT({ email: 'a@b.com' })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuer('https://demo.supabase.co/auth/v1')
      .setExpirationTime('1h')
      .sign(new TextEncoder().encode(TEST_SECRET));

    await expect(verifier.verify(noSub)).rejects.toThrow(UnauthorizedError);
  });
});
