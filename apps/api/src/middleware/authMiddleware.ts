import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { ITokenVerifier } from '../domain/authGateway.js';
import { UnauthorizedError } from '../domain/errors.js';
import type { IUserRepository } from '../repositories/userRepository.js';

export interface AuthMiddlewareDeps {
  tokenVerifier: ITokenVerifier;
  userRepository: IUserRepository;
}

/**
 * Verifies Bearer JWT credentials and attaches the authoritative database user profile.
 */
export function createAuthMiddleware({ tokenVerifier, userRepository }: AuthMiddlewareDeps): RequestHandler {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const header = req.headers.authorization;
      if (!header || !header.startsWith('Bearer ')) {
        throw new UnauthorizedError('Missing or malformed Authorization header');
      }

      const token = header.slice('Bearer '.length).trim();
      if (!token) {
        throw new UnauthorizedError('Missing authentication token');
      }

      const claims = await tokenVerifier.verify(token);
      const user = await userRepository.findById(claims.sub);
      if (!user) {
        throw new UnauthorizedError('Account not found or inactive');
      }

      req.user = user;
      next();
    } catch (error) {
      next(error);
    }
  };
}
