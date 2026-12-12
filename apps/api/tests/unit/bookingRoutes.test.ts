import { randomUUID } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { SignJWT } from 'jose';
import { createApp } from '../../src/app.js';
import { assertBookableEvent, assertCancellableBooking, calculateTotalPriceCents } from '../../src/domain/bookingRules.js';
import { NotFoundError } from '../../src/domain/errors.js';
import { fromCents, toCents } from '../../src/domain/validators.js';
import { createAuthMiddleware } from '../../src/middleware/authMiddleware.js';
import type { IBookingRepository } from '../../src/repositories/bookingRepository.js';
import type { IEventRepository, CreateEventRecord, UpdateEventRecord } from '../../src/repositories/eventRepository.js';
import type { IUserRepository } from '../../src/repositories/userRepository.js';
import { BookingService } from '../../src/services/bookingService.js';
import { EventService } from '../../src/services/eventService.js';
import { SupabaseJwtVerifier } from '../../src/services/supabaseJwtVerifier.js';
import type { BookingWithEvent, EventRecord, UserProfile } from '../../src/types/domain.js';

const TEST_SECRET = 'super-secret-supabase-jwt-test-key-32-chars';

async function signToken(user: UserProfile) {
  return new SignJWT({ email: user.email, app_metadata: { role: user.role } })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(user.id)
    .setIssuer('https://demo.supabase.co/auth/v1')
    .setExpirationTime('1h')
    .sign(new TextEncoder().encode(TEST_SECRET));
}

function createInMemoryStores(initialEvents: EventRecord[]) {
  const events = new Map<string, EventRecord>(initialEvents.map((e) => [e.id, e]));
  const bookings = new Map<string, BookingWithEvent>();

  const eventRepo: IEventRepository = {
    async create(input: CreateEventRecord) {
      const now = new Date().toISOString();
      const rec: EventRecord = {
        id: randomUUID(),
        eventCode: input.eventCode,
        name: input.name,
        venue: input.venue,
        category: input.category,
        dateTime: input.dateTime,
        ticketPrice: fromCents(input.ticketPriceCents),
        seatsAvailable: input.seatsAvailable,
        createdAt: now,
        updatedAt: now
      };
      events.set(rec.id, rec);
      return rec;
    },
    async findById(id) {
      return events.get(id) ?? null;
    },
    async findByEventCode(code) {
      return [...events.values()].find((e) => e.eventCode.toLowerCase() === code.trim().toLowerCase()) ?? null;
    },
    async listUpcoming() {
      return { events: [...events.values()], total: events.size };
    },
    async search() {
      return { events: [...events.values()], total: events.size };
    },
    async update(id, patch: UpdateEventRecord) {
      const e = events.get(id);
      if (!e) return null;
      const updated = {
        ...e,
        ...(patch.ticketPriceCents !== undefined ? { ticketPrice: fromCents(patch.ticketPriceCents) } : {}),
        ...(patch.seatsAvailable !== undefined ? { seatsAvailable: patch.seatsAvailable } : {}),
        ...(patch.dateTime !== undefined ? { dateTime: patch.dateTime } : {})
      };
      events.set(id, updated);
      return updated;
    },
    async hasBookings(id) {
      return [...bookings.values()].some((b) => b.eventId === id);
    },
    async delete(id) {
      return events.delete(id);
    },
    async addSeats(id, seats) {
      const e = events.get(id);
      if (!e) return null;
      const updated = { ...e, seatsAvailable: e.seatsAvailable + seats };
      events.set(id, updated);
      return updated;
    }
  };

  const bookingRepo: IBookingRepository = {
    async bookTickets({ userId, eventId, tickets, now }) {
      const evt = events.get(eventId);
      if (!evt) throw new NotFoundError('Event not found');

      assertBookableEvent(evt, tickets, now);

      const updatedEvt: EventRecord = {
        ...evt,
        seatsAvailable: evt.seatsAvailable - tickets,
        updatedAt: now.toISOString()
      };
      events.set(eventId, updatedEvt);

      const totalPriceCents = calculateTotalPriceCents(toCents(evt.ticketPrice), tickets);
      const booking: BookingWithEvent = {
        id: randomUUID(),
        userId,
        eventId,
        tickets,
        totalPrice: fromCents(totalPriceCents),
        status: 'confirmed',
        bookedAt: now.toISOString(),
        cancelledAt: null,
        event: {
          id: updatedEvt.id,
          eventCode: updatedEvt.eventCode,
          name: updatedEvt.name,
          venue: updatedEvt.venue,
          category: updatedEvt.category,
          dateTime: updatedEvt.dateTime,
          ticketPrice: updatedEvt.ticketPrice,
          seatsAvailable: updatedEvt.seatsAvailable
        }
      };
      bookings.set(booking.id, booking);
      return { booking, event: updatedEvt };
    },
    async listByUser(userId) {
      return [...bookings.values()]
        .filter((b) => b.userId === userId)
        .map((b) => {
          const evt = events.get(b.eventId)!;
          return {
            ...b,
            event: {
              id: evt.id,
              eventCode: evt.eventCode,
              name: evt.name,
              venue: evt.venue,
              category: evt.category,
              dateTime: evt.dateTime,
              ticketPrice: evt.ticketPrice,
              seatsAvailable: evt.seatsAvailable
            }
          };
        });
    },
    async cancelBooking({ bookingId, userId, now }) {
      const existing = bookings.get(bookingId);
      if (!existing) throw new NotFoundError('Booking not found');
      const evt = events.get(existing.eventId)!;

      assertCancellableBooking(
        { userId: existing.userId, status: existing.status, eventDateTime: evt.dateTime },
        userId,
        now
      );

      const updatedEvt: EventRecord = {
        ...evt,
        seatsAvailable: evt.seatsAvailable + existing.tickets,
        updatedAt: now.toISOString()
      };
      events.set(evt.id, updatedEvt);

      const updatedBooking: BookingWithEvent = {
        ...existing,
        status: 'cancelled',
        cancelledAt: now.toISOString(),
        event: {
          id: updatedEvt.id,
          eventCode: updatedEvt.eventCode,
          name: updatedEvt.name,
          venue: updatedEvt.venue,
          category: updatedEvt.category,
          dateTime: updatedEvt.dateTime,
          ticketPrice: updatedEvt.ticketPrice,
          seatsAvailable: updatedEvt.seatsAvailable
        }
      };
      bookings.set(bookingId, updatedBooking);
      return { booking: updatedBooking, event: updatedEvt };
    }
  };

  return { events, bookings, eventRepo, bookingRepo };
}

describe('Bookings REST Endpoints & Business Rules Contract', () => {
  const patronA: UserProfile = {
    id: '550e8400-e29b-41d4-a716-446655440010',
    name: 'Patron A',
    email: 'a@example.com',
    role: 'user',
    createdAt: '',
    updatedAt: ''
  };
  const patronB: UserProfile = {
    id: '550e8400-e29b-41d4-a716-446655440011',
    name: 'Patron B',
    email: 'b@example.com',
    role: 'user',
    createdAt: '',
    updatedAt: ''
  };
  const admin: UserProfile = {
    id: '550e8400-e29b-41d4-a716-446655440012',
    name: 'Admin',
    email: 'admin@example.com',
    role: 'admin',
    createdAt: '',
    updatedAt: ''
  };

  function setupApp(seedEvents: EventRecord[], currentNow = new Date('2027-01-01T10:00:00.000Z')) {
    const users = new Map<string, UserProfile>([
      [patronA.id, patronA],
      [patronB.id, patronB],
      [admin.id, admin]
    ]);
    const userRepository: IUserRepository = {
      findById: async (id) => users.get(id) ?? null,
      findByEmail: async () => null,
      create: async (u) => ({ ...u, createdAt: '', updatedAt: '' }),
      upsertFromAuth: async (u) => ({ ...u, createdAt: '', updatedAt: '' })
    };
    const tokenVerifier = new SupabaseJwtVerifier({
      supabaseUrl: 'https://demo.supabase.co',
      jwtSecret: TEST_SECRET
    });
    const requireAuth = createAuthMiddleware({ tokenVerifier, userRepository });
    const { events, eventRepo, bookingRepo } = createInMemoryStores(seedEvents);
    const eventService = new EventService(eventRepo);
    const bookingService = new BookingService(bookingRepo, () => currentNow);

    const app = createApp({
      checkDatabaseHealth: vi.fn().mockResolvedValue(true),
      corsOrigin: 'http://localhost:3000',
      requireAuth,
      eventService,
      bookingService
    });

    return { app, events, setNow: (d: Date) => { currentNow = d; } };
  }

  it('rejects unauthenticated access to booking endpoints with 401', async () => {
    const { app } = setupApp([]);
    const id = '550e8400-e29b-41d4-a716-446655440000';

    expect((await request(app).post(`/api/events/${id}/book`).send({ tickets: 1 })).status).toBe(401);
    expect((await request(app).get('/api/bookings/me')).status).toBe(401);
    expect((await request(app).post(`/api/bookings/${id}/cancel`)).status).toBe(401);
  });

  it('books tickets, snapshots totalPrice across later price updates, and leaves seats unchanged on invalid requests', async () => {
    const futureEvent: EventRecord = {
      id: '550e8400-e29b-41d4-a716-446655440101',
      eventCode: 'CON-101',
      name: 'Neon Symphony',
      venue: 'Royal Hall',
      category: 'concert',
      dateTime: '2027-06-01T19:00:00.000Z',
      ticketPrice: 49.99,
      seatsAvailable: 5,
      createdAt: '',
      updatedAt: ''
    };
    const pastEvent: EventRecord = {
      id: '550e8400-e29b-41d4-a716-446655440102',
      eventCode: 'PAST-01',
      name: 'Expired Show',
      venue: 'Old Hall',
      category: 'theatre',
      dateTime: '2026-12-01T19:00:00.000Z',
      ticketPrice: 30,
      seatsAvailable: 10,
      createdAt: '',
      updatedAt: ''
    };

    const { app, events } = setupApp([futureEvent, pastEvent]);
    const tokenA = await signToken(patronA);
    const adminToken = await signToken(admin);

    // Invalid ticket counts do not modify seatsAvailable
    for (const invalidBody of [{ tickets: 0 }, { tickets: -1 }, { tickets: 1.5 }, {}]) {
      const bad = await request(app)
        .post(`/api/events/${futureEvent.id}/book`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send(invalidBody);
      expect(bad.status).toBe(400);
      expect(events.get(futureEvent.id)?.seatsAvailable).toBe(5);
    }

    // Exceeding available seats rejected, seats unchanged
    const oversell = await request(app)
      .post(`/api/events/${futureEvent.id}/book`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ tickets: 6 });
    expect(oversell.status).toBe(409);
    expect(events.get(futureEvent.id)?.seatsAvailable).toBe(5);

    // Past event rejected, seats unchanged
    const pastBook = await request(app)
      .post(`/api/events/${pastEvent.id}/book`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ tickets: 1 });
    expect(pastBook.status).toBe(409);
    expect(events.get(pastEvent.id)?.seatsAvailable).toBe(10);

    // Valid booking succeeds and snapshots totalPrice
    const okBook = await request(app)
      .post(`/api/events/${futureEvent.id}/book`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ tickets: 3 });
    expect(okBook.status).toBe(201);
    expect(okBook.body.booking.tickets).toBe(3);
    expect(okBook.body.booking.totalPrice).toBe(149.97);
    expect(okBook.body.booking.status).toBe('confirmed');
    expect(okBook.body.event.seatsAvailable).toBe(2);

    // Admin raises event ticketPrice later -> existing booking totalPrice must stay 149.97
    const priceEdit = await request(app)
      .put(`/api/events/${futureEvent.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ticketPrice: 120 });
    expect(priceEdit.status).toBe(200);

    const myBookings = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(myBookings.status).toBe(200);
    expect(myBookings.body.bookings).toHaveLength(1);
    expect(myBookings.body.bookings[0].totalPrice).toBe(149.97);
  });

  it('enforces owner-only, single-use, pre-start booking cancellation and isolates GET /api/bookings/me', async () => {
    const event: EventRecord = {
      id: '550e8400-e29b-41d4-a716-446655440201',
      eventCode: 'SPT-201',
      name: 'Finals Match',
      venue: 'Arena',
      category: 'sports',
      dateTime: '2027-06-01T19:00:00.000Z',
      ticketPrice: 50,
      seatsAvailable: 10,
      createdAt: '',
      updatedAt: ''
    };

    const { app, events, setNow } = setupApp([event]);
    const tokenA = await signToken(patronA);
    const tokenB = await signToken(patronB);
    const adminToken = await signToken(admin);

    const bookA = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ tickets: 4 });
    const bookingAId = bookA.body.booking.id;
    expect(events.get(event.id)?.seatsAvailable).toBe(6);

    const bookB = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ tickets: 2 });
    const bookingBId = bookB.body.booking.id;
    expect(events.get(event.id)?.seatsAvailable).toBe(4);

    // Patron B only sees Patron B's booking
    const listB = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${tokenB}`);
    expect(listB.body.bookings).toHaveLength(1);
    expect(listB.body.bookings[0].id).toBe(bookingBId);

    // Other user AND even Admin cannot cancel Patron A's booking
    expect(
      (await request(app).post(`/api/bookings/${bookingAId}/cancel`).set('Authorization', `Bearer ${tokenB}`)).status
    ).toBe(403);
    expect(
      (await request(app).post(`/api/bookings/${bookingAId}/cancel`).set('Authorization', `Bearer ${adminToken}`)).status
    ).toBe(403);
    expect(events.get(event.id)?.seatsAvailable).toBe(4);

    // Owner cancels cleanly -> seats restored
    const cancelA = await request(app)
      .post(`/api/bookings/${bookingAId}/cancel`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(cancelA.status).toBe(200);
    expect(cancelA.body.booking.status).toBe('cancelled');
    expect(cancelA.body.event.seatsAvailable).toBe(8);

    // Cannot cancel twice -> seats must NOT be returned a second time
    const secondCancel = await request(app)
      .post(`/api/bookings/${bookingAId}/cancel`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(secondCancel.status).toBe(409);
    expect(events.get(event.id)?.seatsAvailable).toBe(8);

    // Cannot cancel after event has started
    setNow(new Date('2027-06-01T19:00:01.000Z'));
    const lateCancel = await request(app)
      .post(`/api/bookings/${bookingBId}/cancel`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(lateCancel.status).toBe(409);
    expect(events.get(event.id)?.seatsAvailable).toBe(8);
  });
});
