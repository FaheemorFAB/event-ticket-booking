import { describe, expect, it } from 'vitest';
import { bookTicketsSchema } from '../../src/domain/validators.js';

describe('Booking Boundary Validators', () => {
  it('accepts positive whole integers for ticket count', () => {
    expect(bookTicketsSchema.parse({ tickets: 1 })).toEqual({ tickets: 1 });
    expect(bookTicketsSchema.parse({ tickets: 4 })).toEqual({ tickets: 4 });
  });

  it('rejects zero, negative, fractional, string, and missing ticket counts', () => {
    expect(bookTicketsSchema.safeParse({ tickets: 0 }).success).toBe(false);
    expect(bookTicketsSchema.safeParse({ tickets: -2 }).success).toBe(false);
    expect(bookTicketsSchema.safeParse({ tickets: 2.5 }).success).toBe(false);
    expect(bookTicketsSchema.safeParse({ tickets: '2' }).success).toBe(false);
    expect(bookTicketsSchema.safeParse({}).success).toBe(false);
  });
});
