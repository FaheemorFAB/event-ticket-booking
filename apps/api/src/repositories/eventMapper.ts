import { fromCents } from '../domain/validators.js';
import type { EventCategory, EventRecord } from '../types/domain.js';

export const EVENT_COLUMNS =
  'id, event_code, name, venue, category, date_time, ticket_price_cents, seats_available, created_at, updated_at';

export interface EventRow {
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

/**
 * Maps a PostgreSQL events row into the public API EventRecord shape.
 */
export function mapEventRow(row: EventRow): EventRecord {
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
