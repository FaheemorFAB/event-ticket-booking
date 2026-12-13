import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Pool } from 'pg';
import request from 'supertest';
import { createDatabasePool } from '../../src/config/database.js';
import { runMigrations } from '../../src/db/migrate.js';
import { createConfiguredApp } from '../../src/runtime.js';

const testDbUrl = process.env.TEST_DATABASE_URL;

describe.runIf(Boolean(testDbUrl))('Full-Stack HTTP + PostgreSQL Local Auth Flow Integration', () => {
  let pool: Pool;
  let app: ReturnType<typeof createConfiguredApp>['app'];

  beforeAll(async () => {
    pool = createDatabasePool(testDbUrl!, false);
    const client = await pool.connect();
    try {
      await runMigrations(client);
    } finally {
      client.release();
    }

    const runtime = createConfiguredApp(
      {
        NODE_ENV: 'test',
        PORT: 4000,
        CORS_ORIGIN: 'http://localhost:3000',
        DATABASE_URL: testDbUrl!,
        DATABASE_SSL: false,
        JWT_SECRET: 'integration-local-jwt-secret-min-32-chars'
      },
      { pool }
    );
    app = runtime.app;
  });

  afterAll(async () => {
    await pool.end();
  });

  it('executes real DB register, login, RBAC event CRUD, duplicate code rejection, search filters, booking, cancellation, and delete protection', async () => {
    const suffix = Date.now();
    const adminEmail = `int-admin-${suffix}@stagepass.test`;
    const patronEmail = `int-patron-${suffix}@stagepass.test`;

    // 1. Unauthenticated /api/events rejected cleanly
    const unauthRes = await request(app).get('/api/events');
    expect(unauthRes.status).toBe(401);

    // 2. Register patron & admin accounts via LocalAuthGateway -> real Postgres users table
    const regPatron = await request(app).post('/api/auth/register').send({
      name: 'Integration Patron',
      email: patronEmail,
      password: 'Password123!'
    });
    expect(regPatron.status).toBe(201);
    const patronId = regPatron.body.user.id as string;
    const patronToken = regPatron.body.token as string;
    expect(regPatron.body.user).not.toHaveProperty('passwordHash');

    // Duplicate email rejected with 409
    const dupReg = await request(app).post('/api/auth/register').send({
      name: 'Dup Patron',
      email: patronEmail,
      password: 'Password123!'
    });
    expect(dupReg.status).toBe(409);

    const regAdmin = await request(app).post('/api/auth/register').send({
      name: 'Integration Admin',
      email: adminEmail,
      password: 'AdminPassword123!'
    });
    expect(regAdmin.status).toBe(201);
    const adminId = regAdmin.body.user.id as string;

    // Promote integration admin in Postgres, then login so issued JWT carries role='admin'
    await pool.query("UPDATE users SET role = 'admin' WHERE id = $1", [adminId]);
    const badLogin = await request(app).post('/api/auth/login').send({
      email: adminEmail,
      password: 'WrongPassword!'
    });
    expect(badLogin.status).toBe(401);

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: adminEmail,
      password: 'AdminPassword123!'
    });
    expect(adminLogin.status).toBe(200);
    expect(adminLogin.body.user.role).toBe('admin');
    const adminToken = adminLogin.body.token as string;

    // 3. Patron blocked from Admin route (403); Admin creates two events
    const forbiddenCreate = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${patronToken}`)
      .send({
        eventCode: `FORBID-${suffix}`,
        name: 'Blocked',
        venue: 'Hall',
        category: 'concert',
        dateTime: '2028-08-01T18:00:00.000Z',
        ticketPrice: 50,
        seatsAvailable: 10
      });
    expect(forbiddenCreate.status).toBe(403);

    const createEv1 = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: `HTTP-EV1-${suffix}`,
        name: 'Electric Night Concert',
        venue: 'Mumbai Arena',
        category: 'concert',
        dateTime: '2028-08-01T18:00:00.000Z',
        ticketPrice: 80,
        seatsAvailable: 5
      });
    expect(createEv1.status).toBe(201);
    const ev1Id = createEv1.body.event.id as string;

    // Duplicate eventCode rejected with 409
    const dupCodeCreate = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: `http-ev1-${suffix}`,
        name: 'Duplicate',
        venue: 'Mumbai Arena',
        category: 'concert',
        dateTime: '2028-08-02T18:00:00.000Z',
        ticketPrice: 80,
        seatsAvailable: 10
      });
    expect(dupCodeCreate.status).toBe(409);

    const createEv2 = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: `HTTP-EV2-${suffix}`,
        name: 'Architecture Summit',
        venue: 'Delhi Hub',
        category: 'conference',
        dateTime: '2028-11-10T10:00:00.000Z',
        ticketPrice: 150,
        seatsAvailable: 20
      });
    expect(createEv2.status).toBe(201);
    const ev2Id = createEv2.body.event.id as string;

    // Duplicate eventCode on PUT rejected with 409
    const dupCodeUpdate = await request(app)
      .put(`/api/events/${ev2Id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ eventCode: `HTTP-EV1-${suffix}` });
    expect(dupCodeUpdate.status).toBe(409);

    // Search filters across HTTP -> Postgres SQL
    const searchRes = await request(app)
      .get('/api/events/search')
      .set('Authorization', `Bearer ${patronToken}`)
      .query({ venue: 'Delhi Hub', category: 'conference', minPrice: 100, maxPrice: 200 });
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.events.some((e: { id: string }) => e.id === ev2Id)).toBe(true);
    expect(searchRes.body.events.some((e: { id: string }) => e.id === ev1Id)).toBe(false);

    // 4. Booking bounds + valid booking + seat top-up + deletion guard + cancel
    const overBook = await request(app)
      .post(`/api/events/${ev1Id}/book`)
      .set('Authorization', `Bearer ${patronToken}`)
      .send({ tickets: 6 });
    expect(overBook.status).toBe(409);

    const validBook = await request(app)
      .post(`/api/events/${ev1Id}/book`)
      .set('Authorization', `Bearer ${patronToken}`)
      .send({ tickets: 2 });
    expect(validBook.status).toBe(201);
    expect(validBook.body.booking.totalPrice).toBe(160);
    expect(validBook.body.event.seatsAvailable).toBe(3);
    const bookingId = validBook.body.booking.id as string;

    // Add seats by Admin
    const addSeats = await request(app)
      .post(`/api/events/${ev1Id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 10 });
    expect(addSeats.status).toBe(200);
    expect(addSeats.body.event.seatsAvailable).toBe(13);

    // Deleting event with booking returns 409 Conflict
    const deleteBookedEvent = await request(app)
      .delete(`/api/events/${ev1Id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleteBookedEvent.status).toBe(409);

    // Non-owner cannot cancel (403)
    const nonOwnerCancel = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(nonOwnerCancel.status).toBe(403);

    // Owner cancels -> restores seats, rejects second cancel with 409
    const cancelRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${patronToken}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.booking.status).toBe('cancelled');
    expect(cancelRes.body.event.seatsAvailable).toBe(15);

    const secondCancel = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${patronToken}`);
    expect(secondCancel.status).toBe(409);

    // Unbooked ev2 deletes cleanly
    const deleteUnbooked = await request(app)
      .delete(`/api/events/${ev2Id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleteUnbooked.status).toBe(200);

    // Cleanup all rows created by this test
    await pool.query('DELETE FROM bookings WHERE id = $1', [bookingId]);
    await pool.query('DELETE FROM events WHERE id = $1', [ev1Id]);
    await pool.query('DELETE FROM users WHERE id IN ($1, $2)', [patronId, adminId]);
  });
});
