import { randomUUID } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { SignJWT } from 'jose';
import { createApp } from '../../src/app.js';
import { createAuthMiddleware } from '../../src/middleware/authMiddleware.js';
import type { IEventRepository, CreateEventRecord, UpdateEventRecord } from '../../src/repositories/eventRepository.js';
import type { IUserRepository } from '../../src/repositories/userRepository.js';
import { EventService } from '../../src/services/eventService.js';
import { SupabaseJwtVerifier } from '../../src/services/supabaseJwtVerifier.js';
import type { EventRecord, EventSearchCriteria, UserProfile } from '../../src/types/domain.js';

const TEST_SECRET = 'super-secret-supabase-jwt-test-key-32-chars';

function createInMemoryEventRepo(initialEvents: EventRecord[] = [], bookedEventIds = new Set<string>()): IEventRepository {
  const store = new Map<string, EventRecord>(initialEvents.map((e) => [e.id, e]));

  return {
    async create(input: CreateEventRecord): Promise<EventRecord> {
      const now = new Date().toISOString();
      const record: EventRecord = {
        id: randomUUID(),
        eventCode: input.eventCode,
        name: input.name,
        venue: input.venue,
        category: input.category,
        dateTime: input.dateTime,
        ticketPrice: input.ticketPriceCents / 100,
        seatsAvailable: input.seatsAvailable,
        createdAt: now,
        updatedAt: now
      };
      store.set(record.id, record);
      return record;
    },
    async findById(id: string) {
      return store.get(id) ?? null;
    },
    async findByEventCode(eventCode: string) {
      const normalized = eventCode.trim().toLowerCase();
      for (const evt of store.values()) {
        if (evt.eventCode.trim().toLowerCase() === normalized) return evt;
      }
      return null;
    },
    async listUpcoming({ includePast = false, limit = 50, offset = 0 }) {
      const nowMs = Date.now();
      const filtered = [...store.values()]
        .filter((e) => includePast || new Date(e.dateTime).getTime() > nowMs)
        .sort((a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime());
      return {
        events: filtered.slice(offset, offset + limit),
        total: filtered.length
      };
    },
    async search(criteria: EventSearchCriteria) {
      const nowMs = Date.now();
      const filtered = [...store.values()]
        .filter((e) => {
          if (!criteria.includePast && new Date(e.dateTime).getTime() <= nowMs) return false;
          if (criteria.name && !e.name.toLowerCase().includes(criteria.name.toLowerCase())) return false;
          if (criteria.q) {
            const q = criteria.q.toLowerCase();
            const match =
              e.name.toLowerCase().includes(q) ||
              e.venue.toLowerCase().includes(q) ||
              e.eventCode.toLowerCase().includes(q);
            if (!match) return false;
          }
          if (criteria.venue && !e.venue.toLowerCase().includes(criteria.venue.toLowerCase())) return false;
          if (criteria.category && e.category !== criteria.category) return false;
          if (criteria.startDate && new Date(e.dateTime) < new Date(criteria.startDate)) return false;
          if (criteria.endDate && new Date(e.dateTime) > new Date(criteria.endDate)) return false;
          if (criteria.minPrice !== undefined && e.ticketPrice < criteria.minPrice) return false;
          if (criteria.maxPrice !== undefined && e.ticketPrice > criteria.maxPrice) return false;
          return true;
        })
        .sort((a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime());

      const offset = criteria.offset ?? 0;
      const limit = criteria.limit ?? 50;
      return {
        events: filtered.slice(offset, offset + limit),
        total: filtered.length
      };
    },
    async update(id: string, patch: UpdateEventRecord) {
      const existing = store.get(id);
      if (!existing) return null;
      const updated: EventRecord = {
        ...existing,
        ...(patch.eventCode !== undefined ? { eventCode: patch.eventCode } : {}),
        ...(patch.name !== undefined ? { name: patch.name } : {}),
        ...(patch.venue !== undefined ? { venue: patch.venue } : {}),
        ...(patch.category !== undefined ? { category: patch.category } : {}),
        ...(patch.dateTime !== undefined ? { dateTime: patch.dateTime } : {}),
        ...(patch.ticketPriceCents !== undefined ? { ticketPrice: patch.ticketPriceCents / 100 } : {}),
        ...(patch.seatsAvailable !== undefined ? { seatsAvailable: patch.seatsAvailable } : {}),
        updatedAt: new Date().toISOString()
      };
      store.set(id, updated);
      return updated;
    },
    async hasBookings(id: string) {
      return bookedEventIds.has(id);
    },
    async delete(id: string) {
      return store.delete(id);
    },
    async addSeats(id: string, seats: number) {
      const existing = store.get(id);
      if (!existing) return null;
      const updated = {
        ...existing,
        seatsAvailable: existing.seatsAvailable + seats,
        updatedAt: new Date().toISOString()
      };
      store.set(id, updated);
      return updated;
    }
  };
}

async function signToken(user: UserProfile) {
  return new SignJWT({ email: user.email, app_metadata: { role: user.role } })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(user.id)
    .setIssuer('https://demo.supabase.co/auth/v1')
    .setExpirationTime('1h')
    .sign(new TextEncoder().encode(TEST_SECRET));
}

describe('Events REST Endpoints & Authorization Contract', () => {
  const patron: UserProfile = {
    id: '550e8400-e29b-41d4-a716-446655440010',
    name: 'Patron',
    email: 'patron@example.com',
    role: 'user',
    createdAt: '',
    updatedAt: ''
  };
  const admin: UserProfile = {
    id: '550e8400-e29b-41d4-a716-446655440011',
    name: 'Admin',
    email: 'admin@example.com',
    role: 'admin',
    createdAt: '',
    updatedAt: ''
  };

  function setupApp(seedEvents: EventRecord[] = [], bookedIds = new Set<string>()) {
    const users = new Map<string, UserProfile>([
      [patron.id, patron],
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
    const eventRepository = createInMemoryEventRepo(seedEvents, bookedIds);
    const eventService = new EventService(eventRepository);

    const app = createApp({
      checkDatabaseHealth: vi.fn().mockResolvedValue(true),
      corsOrigin: 'http://localhost:3000',
      requireAuth,
      eventService
    });

    return { app };
  }

  it('rejects unauthenticated access to all protected /api/events endpoints with 401', async () => {
    const { app } = setupApp();
    const id = '550e8400-e29b-41d4-a716-446655440000';

    expect((await request(app).get('/api/events')).status).toBe(401);
    expect((await request(app).get('/api/events/search?name=rock')).status).toBe(401);
    expect((await request(app).post('/api/events').send({})).status).toBe(401);
    expect((await request(app).put(`/api/events/${id}`).send({})).status).toBe(401);
    expect((await request(app).delete(`/api/events/${id}`)).status).toBe(401);
    expect((await request(app).post(`/api/events/${id}/add-seats`).send({ seats: 10 })).status).toBe(401);
  });

  it('enforces Admin-only access on POST/PUT/DELETE and add-seats endpoints', async () => {
    const { app } = setupApp();
    const patronToken = await signToken(patron);
    const id = '550e8400-e29b-41d4-a716-446655440000';

    const createRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${patronToken}`)
      .send({
        eventCode: 'CON-1',
        name: 'Show',
        venue: 'Hall',
        category: 'concert',
        dateTime: '2027-08-01T19:00:00Z',
        ticketPrice: 50,
        seatsAvailable: 100
      });
    expect(createRes.status).toBe(403);

    expect(
      (
        await request(app)
          .put(`/api/events/${id}`)
          .set('Authorization', `Bearer ${patronToken}`)
          .send({ name: 'Hacked' })
      ).status
    ).toBe(403);

    expect(
      (
        await request(app)
          .delete(`/api/events/${id}`)
          .set('Authorization', `Bearer ${patronToken}`)
      ).status
    ).toBe(403);

    expect(
      (
        await request(app)
          .post(`/api/events/${id}/add-seats`)
          .set('Authorization', `Bearer ${patronToken}`)
          .send({ seats: 20 })
      ).status
    ).toBe(403);
  });

  it('Admin creates events, enforces unique eventCode, updates details, adds seats, and deletes safely', async () => {
    const { app } = setupApp();
    const adminToken = await signToken(admin);

    const create1 = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'CON-2027-01',
        name: 'Electric Horizon',
        venue: 'Dome Mumbai',
        category: 'concert',
        dateTime: '2027-09-10T18:00:00Z',
        ticketPrice: 89.5,
        seatsAvailable: 100
      });

    expect(create1.status).toBe(201);
    const eventId = create1.body.event.id;
    expect(create1.body.event.ticketPrice).toBe(89.5);

    const dupCreate = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'con-2027-01',
        name: 'Duplicate Code',
        venue: 'Other',
        category: 'concert',
        dateTime: '2027-09-15T18:00:00Z',
        ticketPrice: 50,
        seatsAvailable: 20
      });
    expect(dupCreate.status).toBe(409);

    const addSeats = await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 50 });
    expect(addSeats.status).toBe(200);
    expect(addSeats.body.event.seatsAvailable).toBe(150);

    const badAddSeats = await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 0 });
    expect(badAddSeats.status).toBe(400);

    const updated = await request(app)
      .put(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ eventCode: 'CON-2027-01', venue: 'National Dome Mumbai', ticketPrice: 99 });
    expect(updated.status).toBe(200);
    expect(updated.body.event.venue).toBe('National Dome Mumbai');
    expect(updated.body.event.ticketPrice).toBe(99);

    const del = await request(app)
      .delete(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(del.status).toBe(200);
    expect(del.body.deleted).toBe(true);
  });

  it('lists only upcoming events on GET /api/events and supports multi-criteria GET /api/events/search', async () => {
    const pastEvent: EventRecord = {
      id: '550e8400-e29b-41d4-a716-446655440020',
      eventCode: 'PAST-01',
      name: 'Past Concert',
      venue: 'Old Hall',
      category: 'concert',
      dateTime: '2020-01-01T18:00:00.000Z',
      ticketPrice: 25,
      seatsAvailable: 10,
      createdAt: '',
      updatedAt: ''
    };
    const concert: EventRecord = {
      id: '550e8400-e29b-41d4-a716-446655440021',
      eventCode: 'CON-01',
      name: 'Symphony of Shadows',
      venue: 'Royal Opera Mumbai',
      category: 'concert',
      dateTime: '2027-05-10T18:00:00.000Z',
      ticketPrice: 75,
      seatsAvailable: 50,
      createdAt: '',
      updatedAt: ''
    };
    const conference: EventRecord = {
      id: '550e8400-e29b-41d4-a716-446655440022',
      eventCode: 'CNF-01',
      name: 'Systems Craft Summit',
      venue: 'Tech Center Bengaluru',
      category: 'conference',
      dateTime: '2027-06-20T09:00:00.000Z',
      ticketPrice: 150,
      seatsAvailable: 200,
      createdAt: '',
      updatedAt: ''
    };

    const { app } = setupApp([pastEvent, concert, conference]);
    const patronToken = await signToken(patron);

    const listRes = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${patronToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.events.map((e: EventRecord) => e.eventCode)).toEqual(['CON-01', 'CNF-01']);

    const byName = await request(app)
      .get('/api/events/search?name=symphony')
      .set('Authorization', `Bearer ${patronToken}`);
    expect(byName.status).toBe(200);
    expect(byName.body.events).toHaveLength(1);
    expect(byName.body.events[0].eventCode).toBe('CON-01');

    const byVenueAndCategory = await request(app)
      .get('/api/events/search?venue=Bengaluru&category=conference')
      .set('Authorization', `Bearer ${patronToken}`);
    expect(byVenueAndCategory.status).toBe(200);
    expect(byVenueAndCategory.body.events).toHaveLength(1);
    expect(byVenueAndCategory.body.events[0].eventCode).toBe('CNF-01');

    const byDateAndPrice = await request(app)
      .get(
        '/api/events/search?startDate=2027-05-01T00:00:00Z&endDate=2027-05-31T23:59:59Z&minPrice=50&maxPrice=100'
      )
      .set('Authorization', `Bearer ${patronToken}`);
    expect(byDateAndPrice.status).toBe(200);
    expect(byDateAndPrice.body.events.map((e: EventRecord) => e.eventCode)).toEqual(['CON-01']);

    const byId = await request(app)
      .get(`/api/events/${concert.id}`)
      .set('Authorization', `Bearer ${patronToken}`);
    expect(byId.status).toBe(200);
    expect(byId.body.event.eventCode).toBe('CON-01');

    const badId = await request(app)
      .get('/api/events/not-a-uuid')
      .set('Authorization', `Bearer ${patronToken}`);
    expect(badId.status).toBe(400);

    const missingId = await request(app)
      .get('/api/events/550e8400-e29b-41d4-a716-446655440099')
      .set('Authorization', `Bearer ${patronToken}`);
    expect(missingId.status).toBe(404);
  });

  it('rejects deleting an event that has existing bookings with 409 Conflict', async () => {
    const bookedEvent: EventRecord = {
      id: '550e8400-e29b-41d4-a716-446655440030',
      eventCode: 'CON-BOOKED',
      name: 'Sold Show',
      venue: 'Arena',
      category: 'concert',
      dateTime: '2027-10-01T18:00:00.000Z',
      ticketPrice: 60,
      seatsAvailable: 10,
      createdAt: '',
      updatedAt: ''
    };
    const { app } = setupApp([bookedEvent], new Set([bookedEvent.id]));
    const adminToken = await signToken(admin);

    const res = await request(app)
      .delete(`/api/events/${bookedEvent.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });
});
