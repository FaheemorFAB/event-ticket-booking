import { describe, expect, it } from 'vitest';
import {
  assertBookableEvent,
  assertCancellableBooking,
  calculateTotalPriceCents
} from '../../src/domain/bookingRules.js';
import { ConflictError, ForbiddenError } from '../../src/domain/errors.js';

describe('Booking Domain Business Rules', () => {
  const now = new Date('2027-01-10T12:00:00.000Z');

  it('computes exact total price in cents without floating-point drift', () => {
    expect(calculateTotalPriceCents(1999, 3)).toBe(5997);
    expect(calculateTotalPriceCents(4950, 2)).toBe(9900);
  });

  it('allows booking future events with sufficient seats and rejects past or oversold events', () => {
    expect(() =>
      assertBookableEvent(
        { dateTime: '2027-01-10T12:00:01.000Z', seatsAvailable: 5 },
        5,
        now
      )
    ).not.toThrow();

    expect(() =>
      assertBookableEvent(
        { dateTime: '2027-01-10T12:00:00.000Z', seatsAvailable: 5 },
        1,
        now
      )
    ).toThrow(ConflictError);

    expect(() =>
      assertBookableEvent(
        { dateTime: '2027-01-09T12:00:00.000Z', seatsAvailable: 5 },
        1,
        now
      )
    ).toThrow(ConflictError);

    expect(() =>
      assertBookableEvent(
        { dateTime: '2027-02-01T12:00:00.000Z', seatsAvailable: 2 },
        3,
        now
      )
    ).toThrow(ConflictError);
  });

  it('enforces owner-only, single-use, and pre-start cancellation rules', () => {
    expect(() =>
      assertCancellableBooking(
        { userId: 'u1', status: 'confirmed', eventDateTime: '2027-02-01T12:00:00.000Z' },
        'u1',
        now
      )
    ).not.toThrow();

    expect(() =>
      assertCancellableBooking(
        { userId: 'u1', status: 'confirmed', eventDateTime: '2027-02-01T12:00:00.000Z' },
        'u2',
        now
      )
    ).toThrow(ForbiddenError);

    expect(() =>
      assertCancellableBooking(
        { userId: 'u1', status: 'cancelled', eventDateTime: '2027-02-01T12:00:00.000Z' },
        'u1',
        now
      )
    ).toThrow(ConflictError);

    expect(() =>
      assertCancellableBooking(
        { userId: 'u1', status: 'confirmed', eventDateTime: '2027-01-10T12:00:00.000Z' },
        'u1',
        now
      )
    ).toThrow(ConflictError);
  });
});
