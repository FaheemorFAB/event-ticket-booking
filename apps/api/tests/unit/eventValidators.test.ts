import { describe, expect, it } from 'vitest';
import {
  addSeatsSchema,
  createEventSchema,
  searchEventsQuerySchema,
  updateEventSchema,
  uuidParamSchema
} from '../../src/domain/validators.js';

describe('Event Boundary Validators', () => {
  it('validates and normalizes createEvent payload', () => {
    const parsed = createEventSchema.parse({
      eventCode: '  CON-2027-99 ',
      name: '  Neon Nights Tour  ',
      venue: '  Royal Arena  ',
      category: 'Concert',
      dateTime: '2027-06-15T19:30:00.000Z',
      ticketPrice: 49.99,
      seatsAvailable: 150
    });

    expect(parsed).toEqual({
      eventCode: 'CON-2027-99',
      name: 'Neon Nights Tour',
      venue: 'Royal Arena',
      category: 'concert',
      dateTime: '2027-06-15T19:30:00.000Z',
      ticketPrice: 49.99,
      seatsAvailable: 150
    });
  });

  it('rejects negative prices, fractional seats, invalid categories, and malformed dates', () => {
    expect(
      createEventSchema.safeParse({
        eventCode: 'E1',
        name: 'Show',
        venue: 'Hall',
        category: 'concert',
        dateTime: '2027-06-15T19:30:00Z',
        ticketPrice: -5,
        seatsAvailable: 10
      }).success
    ).toBe(false);

    expect(
      createEventSchema.safeParse({
        eventCode: 'E1',
        name: 'Show',
        venue: 'Hall',
        category: 'concert',
        dateTime: '2027-06-15T19:30:00Z',
        ticketPrice: 20,
        seatsAvailable: 10.5
      }).success
    ).toBe(false);

    expect(
      createEventSchema.safeParse({
        eventCode: 'E1',
        name: 'Show',
        venue: 'Hall',
        category: 'circus',
        dateTime: '2027-06-15T19:30:00Z',
        ticketPrice: 20,
        seatsAvailable: 10
      }).success
    ).toBe(false);

    expect(
      createEventSchema.safeParse({
        eventCode: 'E1',
        name: 'Show',
        venue: 'Hall',
        category: 'theatre',
        dateTime: 'not-a-date',
        ticketPrice: 20,
        seatsAvailable: 10
      }).success
    ).toBe(false);
  });

  it('requires at least one updatable field in updateEventSchema', () => {
    expect(updateEventSchema.safeParse({}).success).toBe(false);
    expect(updateEventSchema.safeParse({ venue: 'New Dome' }).success).toBe(true);
  });

  it('validates whole positive seats in addSeatsSchema and valid UUID params', () => {
    expect(addSeatsSchema.parse({ seats: 50 })).toEqual({ seats: 50 });
    expect(addSeatsSchema.safeParse({ seats: 0 }).success).toBe(false);
    expect(addSeatsSchema.safeParse({ seats: -10 }).success).toBe(false);
    expect(addSeatsSchema.safeParse({ seats: 2.5 }).success).toBe(false);

    expect(uuidParamSchema.safeParse({ id: '550e8400-e29b-41d4-a716-446655440000' }).success).toBe(true);
    expect(uuidParamSchema.safeParse({ id: 'not-a-uuid' }).success).toBe(false);
  });

  it('rejects inverted date ranges and price ranges in searchEventsQuerySchema', () => {
    expect(
      searchEventsQuerySchema.safeParse({
        startDate: '2027-08-01T00:00:00Z',
        endDate: '2027-07-01T00:00:00Z'
      }).success
    ).toBe(false);

    expect(
      searchEventsQuerySchema.safeParse({
        minPrice: '100',
        maxPrice: '50'
      }).success
    ).toBe(false);

    const valid = searchEventsQuerySchema.parse({
      name: 'Symphony',
      category: 'Concert',
      minPrice: '20',
      maxPrice: '120'
    });
    expect(valid.category).toBe('concert');
    expect(valid.minPrice).toBe(20);
    expect(valid.maxPrice).toBe(120);
  });
});
