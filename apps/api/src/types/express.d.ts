import type { UserProfile } from './domain.js';

declare global {
  namespace Express {
    interface Request {
      user?: UserProfile;
      validatedQuery?: unknown;
      validatedParams?: unknown;
    }
  }
}

export {};
