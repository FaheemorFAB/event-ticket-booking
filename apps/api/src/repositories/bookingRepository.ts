import type { Pool } from 'pg';
import { withTransaction } from '../config/database.js';
import {
  assertBookableEvent,
  assertCancellableBooking,
  calculateTotalPriceCents
} from '../domain/bookingRules.js';
import { NotFoundError } from '../domain/errors.js';
import { fromCents } from '../domain/validators.js';
import type {
  BookingActionResult,
  BookingStatus,
  BookingWithEvent,
  EventCategory,
  EventRecord
} from '../types/domain.js';

export interface BookTicketsCommand {
  userId: string;
  eventId: string;
  tickets: number;
  now: Date;
}

export interface CancelBookingCommand {
  bookingId: string;
  userId: string;
  now: Date;
}

export interface IBookingRepository {
  bookTickets(cmd: BookTicketsCommand): Promise<BookingActionResult>;
  listByUser(userId: string): Promise<BookingWithEvent[]>;
  cancelBooking(cmd: CancelBookingCommand): Promise<BookingActionResult>;
}

interface EventRow {
  id: string;
  event_code: string;
  name: string;
  venue: string;
  category: EventCategory;
  date_time: Date | string;
  ticket_price_cents: number;
  seats_available: number;
  created_at: Date | string;
  updated_at: Date | string;
}

interface BookingRow {
  id: string;
  user_id: string;
  event_id: string;
  tickets: number;
  total_price_cents: number;
  status: BookingStatus;
  booked_at: Date | string;
  cancelled_at: Date | string | null;
}

interface JoinedBookingRow extends BookingRow {
  event_code: string;
  event_name: string;
  event_venue: string;
  event_category: EventCategory;
  event_date_time: Date | string;
  event_ticket_price_cents: number;
  event_seats_available: number;
}

function mapEvent(row: EventRow): EventRecord {
  return {
    id: row.id,
    eventCode: row.event_code,
    name: row.name,
    venue: row.venue,
    category: row.category,
    dateTime: new Date(row.date_time).toISOString(),
    ticketPrice: fromCents(row.ticket_price_cents),
    seatsAvailable: row.seats_available,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString()
  };
}

function mapBookingWithEvent(row: BookingRow, event: EventRecord): BookingWithEvent {
  return {
    id: row.id,
    userId: row.user_id,
    eventId: row.event_id,
    tickets: row.tickets,
    totalPrice: fromCents(row.total_price_cents),
    status: row.status,
    bookedAt: new Date(row.booked_at).toISOString(),
    cancelledAt: row.cancelled_at ? new Date(row.cancelled_at).toISOString() : null,
    event: {
      id: event.id,
      eventCode: event.eventCode,
      name: event.name,
      venue: event.venue,
      category: event.category,
      dateTime: event.dateTime,
      ticketPrice: event.ticketPrice,
      seatsAvailable: event.seatsAvailable
    }
  };
}

function mapJoinedBookingRow(row: JoinedBookingRow): BookingWithEvent {
  return {
    id: row.id,
    userId: row.user_id,
    eventId: row.event_id,
    tickets: row.tickets,
    totalPrice: fromCents(row.total_price_cents),
    status: row.status,
    bookedAt: new Date(row.booked_at).toISOString(),
    cancelledAt: row.cancelled_at ? new Date(row.cancelled_at).toISOString() : null,
    event: {
      id: row.event_id,
      eventCode: row.event_code,
      name: row.event_name,
      venue: row.event_venue,
      category: row.event_category,
      dateTime: new Date(row.event_date_time).toISOString(),
      ticketPrice: fromCents(row.event_ticket_price_cents),
      seatsAvailable: row.event_seats_available
    }
  };
}

/**
 * PostgreSQL repository executing ACID row-locked transactions for ticket bookings and cancellations.
 */
export class PostgresBookingRepository implements IBookingRepository {
  constructor(private readonly pool: Pool) {}

  async bookTickets(cmd: BookTicketsCommand): Promise<BookingActionResult> {
    return withTransaction(this.pool, async (client) => {
      const eventResult = await client.query<EventRow>(
        `SELECT id, event_code, name, venue, category, date_time, ticket_price_cents, seats_available, created_at, updated_at
         FROM events
         WHERE id = $1
         FOR UPDATE`,
        [cmd.eventId]
      );

      const eventRow = eventResult.rows[0];
      if (!eventRow) {
        throw new NotFoundError('Event not found');
      }

      assertBookableEvent(
        { dateTime: eventRow.date_time, seatsAvailable: eventRow.seats_available },
        cmd.tickets,
        cmd.now
      );

      const updatedEventResult = await client.query<EventRow>(
        `UPDATE events
         SET seats_available = seats_available - $1,
             updated_at = NOW()
         WHERE id = $2
         RETURNING id, event_code, name, venue, category, date_time, ticket_price_cents, seats_available, created_at, updated_at`,
        [cmd.tickets, cmd.eventId]
      );

      const totalPriceCents = calculateTotalPriceCents(eventRow.ticket_price_cents, cmd.tickets);

      const bookingResult = await client.query<BookingRow>(
        `INSERT INTO bookings (user_id, event_id, tickets, total_price_cents, status, booked_at)
         VALUES ($1, $2, $3, $4, 'confirmed', $5)
         RETURNING id, user_id, event_id, tickets, total_price_cents, status, booked_at, cancelled_at`,
        [cmd.userId, cmd.eventId, cmd.tickets, totalPriceCents, cmd.now.toISOString()]
      );

      const event = mapEvent(updatedEventResult.rows[0]!);
      const booking = mapBookingWithEvent(bookingResult.rows[0]!, event);
      return { booking, event };
    });
  }

  async listByUser(userId: string): Promise<BookingWithEvent[]> {
    const result = await this.pool.query<JoinedBookingRow>(
      `SELECT
         b.id,
         b.user_id,
         b.event_id,
         b.tickets,
         b.total_price_cents,
         b.status,
         b.booked_at,
         b.cancelled_at,
         e.event_code,
         e.name AS event_name,
         e.venue AS event_venue,
         e.category AS event_category,
         e.date_time AS event_date_time,
         e.ticket_price_cents AS event_ticket_price_cents,
         e.seats_available AS event_seats_available
       FROM bookings b
       JOIN events e ON e.id = b.event_id
       WHERE b.user_id = $1
       ORDER BY b.booked_at DESC`,
      [userId]
    );

    return result.rows.map(mapJoinedBookingRow);
  }

  async cancelBooking(cmd: CancelBookingCommand): Promise<BookingActionResult> {
    return withTransaction(this.pool, async (client) => {
      const joinedResult = await client.query<JoinedBookingRow>(
        `SELECT
           b.id,
           b.user_id,
           b.event_id,
           b.tickets,
           b.total_price_cents,
           b.status,
           b.booked_at,
           b.cancelled_at,
           e.event_code,
           e.name AS event_name,
           e.venue AS event_venue,
           e.category AS event_category,
           e.date_time AS event_date_time,
           e.ticket_price_cents AS event_ticket_price_cents,
           e.seats_available AS event_seats_available
         FROM bookings b
         JOIN events e ON e.id = b.event_id
         WHERE b.id = $1
         FOR UPDATE OF b, e`,
        [cmd.bookingId]
      );

      const row = joinedResult.rows[0];
      if (!row) {
        throw new NotFoundError('Booking not found');
      }

      assertCancellableBooking(
        {
          userId: row.user_id,
          status: row.status,
          eventDateTime: row.event_date_time
        },
        cmd.userId,
        cmd.now
      );

      const updatedBookingResult = await client.query<BookingRow>(
        `UPDATE bookings
         SET status = 'cancelled',
             cancelled_at = $1
         WHERE id = $2
         RETURNING id, user_id, event_id, tickets, total_price_cents, status, booked_at, cancelled_at`,
        [cmd.now.toISOString(), cmd.bookingId]
      );

      const updatedEventResult = await client.query<EventRow>(
        `UPDATE events
         SET seats_available = seats_available + $1,
             updated_at = NOW()
         WHERE id = $2
         RETURNING id, event_code, name, venue, category, date_time, ticket_price_cents, seats_available, created_at, updated_at`,
        [row.tickets, row.event_id]
      );

      const event = mapEvent(updatedEventResult.rows[0]!);
      const booking = mapBookingWithEvent(updatedBookingResult.rows[0]!, event);
      return { booking, event };
    });
  }
}
