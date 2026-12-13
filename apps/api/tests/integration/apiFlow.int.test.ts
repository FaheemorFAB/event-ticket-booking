import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Pool } from 'pg';
import request from 'supertest';
import { createDatabasePool } from '../../src/config/database.js';
import { runMigrations } from '../../src/db/migrate.js';
import { createConfiguredApp } from '../../src/runtime.js';

const testDbUrl = process.env.TEST_DATABASE_URL;

describe.runIf(Boolean(testDbUrl))('Full-Stack HTTP + PostgreSQL Local Auth Integration', () => {
  let pool: Pool;
  let app: ReturnType<typeof createConfiguredApp>['app'];
  const createdUserIds: string[] = [];
  const createdEventIds: string[] = [];

  async function registerPatron(name: string, email: string, password = 'Password123!') {
    const res = await request(app).post('/api/auth/register').send({ name, email, password });
    expect(res.status).toBe(201);
    const id = res.body.user.id as string;
    createdUserIds.push(id);
    return { id, token: res.body.token as string };
  }

  async function createPromotedAdmin(tag: string) {
    const email = `int-admin-${tag}-${Date.now()}@stagepass.test`;
    const password = 'AdminPassword123!';
    const { id } = await registerPatron(`Admin ${tag}`, email, password);
    await pool.query("UPDATE users SET role = 'admin' WHERE id = $1", [id]);

    const loginRes = await request(app).post('/api/auth/login').send({ email, password });
    expect(loginRes.status).toBe(200);
    return { id, token: loginRes.body.token as string };
  }

  async function createEventAsAdmin(
    adminToken: string,
    overrides: Partial<{
      eventCode: string;
      name: string;
      venue: string;
      category: 'concert' | 'conference' | 'sports' | 'theatre';
      dateTime: string;
      ticketPrice: number;
      seatsAvailable: number;
    }> = {}
  ) {
    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: `INT-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
        name: 'Integration Stage Show',
        venue: 'Mumbai Dome',
        category: 'concert',
        dateTime: '2028-08-01T18:00:00.000Z',
        ticketPrice: 80,
        seatsAvailable: 10,
        ...overrides
      });
    expect(res.status).toBe(201);
    const id = res.body.event.id as string;
    createdEventIds.push(id);
    return res.body.event as { id: string; eventCode: string; seatsAvailable: number };
  }

  beforeAll(async () => {
    pool = createDatabasePool(testDbUrl!, false);
    const client = await pool.connect();
    try {
      await runMigrations(client);
    } finally {
      client.release();
    }

    app = createConfiguredApp(
      {
        NODE_ENV: 'test',
        PORT: 4000,
        CORS_ORIGIN: 'http://localhost:3000',
        DATABASE_URL: testDbUrl!,
        DATABASE_SSL: false,
        JWT_SECRET: 'integration-local-jwt-secret-min-32-chars'
      },
      { pool }
    ).app;
  });

  afterAll(async () => {
    if (createdEventIds.length > 0) {
      await pool.query('DELETE FROM bookings WHERE event_id = ANY($1::uuid[])', [createdEventIds]);
      await pool.query('DELETE FROM events WHERE id = ANY($1::uuid[])', [createdEventIds]);
    }
    if (createdUserIds.length > 0) {
      await pool.query('DELETE FROM bookings WHERE user_id = ANY($1::uuid[])', [createdUserIds]);
      await pool.query('DELETE FROM users WHERE id = ANY($1::uuid[])', [createdUserIds]);
    }
    await pool.end();
  });

  it('rejects unauthenticated requests, prevents duplicate emails, and verifies passwords via PostgreSQL', async () => {
    const unauthRes = await request(app).get('/api/events');
    expect(unauthRes.status).toBe(401);

    const email = `auth-flow-${Date.now()}@stagepass.test`;
    const reg = await registerPatron('Auth Flow Patron', email);

    const dup = await request(app).post('/api/auth/register').send({
      name: 'Duplicate',
      email,
      password: 'Password123!'
    });
    expect(dup.status).toBe(409);

    const badLogin = await request(app).post('/api/auth/login').send({
      email,
      password: 'WrongPassword!'
    });
    expect(badLogin.status).toBe(401);

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${reg.token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe(email);
    expect(meRes.body.user).not.toHaveProperty('passwordHash');
  });

  it('enforces Admin RBAC on mutations and rejects duplicate event codes case-insensitively on POST and PUT', async () => {
    const suffix = Date.now();
    const patron = await registerPatron('RBAC Patron', `rbac-patron-${suffix}@stagepass.test`);
    const admin = await createPromotedAdmin(`rbac-${suffix}`);

    const forbidden = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${patron.token}`)
      .send({
        eventCode: `FORBID-${suffix}`,
        name: 'Forbidden',
        venue: 'Hall',
        category: 'concert',
        dateTime: '2028-08-01T18:00:00.000Z',
        ticketPrice: 50,
        seatsAvailable: 10
      });
    expect(forbidden.status).toBe(403);

    await createEventAsAdmin(admin.token, { eventCode: `UNIQ-1-${suffix}` });
    const ev2 = await createEventAsAdmin(admin.token, { eventCode: `UNIQ-2-${suffix}` });

    const dupCreate = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        eventCode: `  uniq-1-${suffix}  `,
        name: 'Duplicate Code',
        venue: 'Hall',
        category: 'concert',
        dateTime: '2028-08-02T18:00:00.000Z',
        ticketPrice: 50,
        seatsAvailable: 10
      });
    expect(dupCreate.status).toBe(409);

    const dupUpdate = await request(app)
      .put(`/api/events/${ev2.id}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ eventCode: `uniq-1-${suffix}` });
    expect(dupUpdate.status).toBe(409);
  });

  it('filters upcoming and past events across category, venue, date range, and price range via GET /api/events/search', async () => {
    const suffix = Date.now();
    const patron = await registerPatron('Search Patron', `search-${suffix}@stagepass.test`);
    const admin = await createPromotedAdmin(`search-${suffix}`);

    const match = await createEventAsAdmin(admin.token, {
      eventCode: `SRCH-M-${suffix}`,
      name: 'Systems Summit Live',
      venue: 'Delhi Convention Hub',
      category: 'conference',
      dateTime: '2028-11-10T10:00:00.000Z',
      ticketPrice: 150
    });
    const other = await createEventAsAdmin(admin.token, {
      eventCode: `SRCH-O-${suffix}`,
      name: 'Indie Night',
      venue: 'Mumbai Arena',
      category: 'concert',
      dateTime: '2028-08-01T18:00:00.000Z',
      ticketPrice: 40
    });
    const past = await createEventAsAdmin(admin.token, {
      eventCode: `SRCH-P-${suffix}`,
      name: `Legacy Show ${suffix}`,
      venue: 'Old Stage',
      category: 'theatre',
      dateTime: '2020-01-10T18:00:00.000Z',
      ticketPrice: 30
    });

    const filtered = await request(app)
      .get('/api/events/search')
      .set('Authorization', `Bearer ${patron.token}`)
      .query({
        venue: 'Delhi Convention',
        category: 'conference',
        startDate: '2028-11-01T00:00:00.000Z',
        endDate: '2028-11-30T23:59:59.000Z',
        minPrice: 100,
        maxPrice: 200
      });
    expect(filtered.status).toBe(200);
    expect(filtered.body.events.some((e: { id: string }) => e.id === match.id)).toBe(true);
    expect(filtered.body.events.some((e: { id: string }) => e.id === other.id)).toBe(false);

    const excludedPast = await request(app)
      .get('/api/events/search')
      .set('Authorization', `Bearer ${patron.token}`)
      .query({ name: `Legacy Show ${suffix}` });
    expect(excludedPast.body.events).toHaveLength(0);

    const includedPast = await request(app)
      .get('/api/events/search')
      .set('Authorization', `Bearer ${patron.token}`)
      .query({ name: `Legacy Show ${suffix}`, includePast: 'true' });
    expect(includedPast.body.events.some((e: { id: string }) => e.id === past.id)).toBe(true);
  });

  it('enforces ticket limits, blocks past-event bookings, and tops up seats atomically via /add-seats', async () => {
    const suffix = Date.now();
    const patron = await registerPatron('Book Patron', `book-${suffix}@stagepass.test`);
    const admin = await createPromotedAdmin(`book-${suffix}`);

    const upcoming = await createEventAsAdmin(admin.token, {
      eventCode: `BK-UP-${suffix}`,
      ticketPrice: 80,
      seatsAvailable: 4
    });
    const past = await createEventAsAdmin(admin.token, {
      eventCode: `BK-PAST-${suffix}`,
      dateTime: '2020-02-01T18:00:00.000Z',
      seatsAvailable: 10
    });

    const overLimit = await request(app)
      .post(`/api/events/${upcoming.id}/book`)
      .set('Authorization', `Bearer ${patron.token}`)
      .send({ tickets: 5 });
    expect(overLimit.status).toBe(409);

    const pastBooking = await request(app)
      .post(`/api/events/${past.id}/book`)
      .set('Authorization', `Bearer ${patron.token}`)
      .send({ tickets: 1 });
    expect(pastBooking.status).toBe(409);

    const validBook = await request(app)
      .post(`/api/events/${upcoming.id}/book`)
      .set('Authorization', `Bearer ${patron.token}`)
      .send({ tickets: 2 });
    expect(validBook.status).toBe(201);
    expect(validBook.body.booking.totalPrice).toBe(160);
    expect(validBook.body.event.seatsAvailable).toBe(2);

    const addSeats = await request(app)
      .post(`/api/events/${upcoming.id}/add-seats`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ seats: 10 });
    expect(addSeats.status).toBe(200);
    expect(addSeats.body.event.seatsAvailable).toBe(12);
  });

  it('blocks deleting events with existing bookings (409) and deletes unbooked events cleanly (200)', async () => {
    const suffix = Date.now();
    const patron = await registerPatron('Del Patron', `del-${suffix}@stagepass.test`);
    const admin = await createPromotedAdmin(`del-${suffix}`);

    const bookedEvent = await createEventAsAdmin(admin.token, {
      eventCode: `DEL-BK-${suffix}`,
      seatsAvailable: 10
    });
    const freeEvent = await createEventAsAdmin(admin.token, {
      eventCode: `DEL-FR-${suffix}`,
      seatsAvailable: 10
    });

    await request(app)
      .post(`/api/events/${bookedEvent.id}/book`)
      .set('Authorization', `Bearer ${patron.token}`)
      .send({ tickets: 1 });

    const blockedDelete = await request(app)
      .delete(`/api/events/${bookedEvent.id}`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(blockedDelete.status).toBe(409);

    const cleanDelete = await request(app)
      .delete(`/api/events/${freeEvent.id}`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(cleanDelete.status).toBe(200);
  });

  it('enforces owner-only cancellation, restores seats, rejects double cancellation, and blocks post-start cancellation', async () => {
    const suffix = Date.now();
    const owner = await registerPatron('Cancel Owner', `owner-${suffix}@stagepass.test`);
    const other = await registerPatron('Cancel Other', `other-${suffix}@stagepass.test`);
    const admin = await createPromotedAdmin(`cancel-${suffix}`);

    const futureEvent = await createEventAsAdmin(admin.token, {
      eventCode: `CAN-F-${suffix}`,
      seatsAvailable: 10
    });

    const bookRes = await request(app)
      .post(`/api/events/${futureEvent.id}/book`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ tickets: 3 });
    const bookingId = bookRes.body.booking.id as string;

    const forbiddenCancel = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${other.token}`);
    expect(forbiddenCancel.status).toBe(403);

    const ownerCancel = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(ownerCancel.status).toBe(200);
    expect(ownerCancel.body.booking.status).toBe('cancelled');
    expect(ownerCancel.body.event.seatsAvailable).toBe(10);

    const doubleCancel = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(doubleCancel.status).toBe(409);

    // Seed a confirmed booking on a show that has already started and verify POST /cancel blocks it
    const startedShow = await createEventAsAdmin(admin.token, {
      eventCode: `CAN-PAST-${suffix}`,
      dateTime: '2020-01-01T18:00:00.000Z',
      seatsAvailable: 5
    });
    const inserted = await pool.query<{ id: string }>(
      `INSERT INTO bookings (user_id, event_id, tickets, total_price_cents, status)
       VALUES ($1, $2, 2, 16000, 'confirmed')
       RETURNING id`,
      [owner.id, startedShow.id]
    );
    const postStartCancel = await request(app)
      .post(`/api/bookings/${inserted.rows[0]!.id}/cancel`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(postStartCancel.status).toBe(409);
  });
});
