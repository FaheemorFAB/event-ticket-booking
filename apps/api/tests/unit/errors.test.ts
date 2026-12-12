import { describe, expect, it } from 'vitest';
import {
  AppError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ServiceUnavailableError,
  UnauthorizedError,
  ValidationError
} from '../../src/domain/errors.js';

describe('Domain Error Hierarchy', () => {
  it('constructs ValidationError with 400 status and optional details', () => {
    const err = new ValidationError('Invalid input', { field: 'tickets' });
    expect(err).toBeInstanceOf(AppError);
    expect(err.statusCode).toBe(400);
    expect(err.code).toBe('VALIDATION_ERROR');
    expect(err.message).toBe('Invalid input');
    expect(err.details).toEqual({ field: 'tickets' });
  });

  it('constructs Unauthorized, Forbidden, NotFound, Conflict, and ServiceUnavailable errors', () => {
    expect(new UnauthorizedError().statusCode).toBe(401);
    expect(new UnauthorizedError().code).toBe('UNAUTHORIZED');

    expect(new ForbiddenError().statusCode).toBe(403);
    expect(new ForbiddenError().code).toBe('FORBIDDEN');

    expect(new NotFoundError('Event not found').statusCode).toBe(404);
    expect(new NotFoundError('Event not found').code).toBe('NOT_FOUND');

    expect(new ConflictError('Duplicate eventCode').statusCode).toBe(409);
    expect(new ConflictError('Duplicate eventCode').code).toBe('CONFLICT');

    expect(new ServiceUnavailableError().statusCode).toBe(503);
    expect(new ServiceUnavailableError().code).toBe('SERVICE_UNAVAILABLE');
  });
});
