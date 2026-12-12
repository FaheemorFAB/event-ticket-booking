import type { Pool } from 'pg';
import { fromCents, toCents } from '../domain/validators.js';
import type {
  EventCategory,
  EventRecord,
  EventSearchCriteria,
  PaginatedEvents
} from '../types/domain.js';

export interface CreateEventRecord {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  dateTime: string;
  ticketPriceCents: number;
  seatsAvailable: number;
}

export type UpdateEventRecord = Partial<CreateEventRecord>;

export interface ListEventsOptions {
  includePast?: boolean;
  limit?: number;
  offset?: number;
}

export interface IEventRepository {
  create(input: CreateEventRecord): Promise<EventRecord>;
  findById(id: string): Promise<EventRecord | null>;
  findByEventCode(eventCode: string): Promise<EventRecord | null>;
  listUpcoming(options: ListEventsOptions): Promise<PaginatedEvents>;
  search(criteria: EventSearchCriteria): Promise<PaginatedEvents>;
  update(id: string, patch: UpdateEventRecord): Promise<EventRecord | null>;
  hasBookings(id: string): Promise<boolean>;
  delete(id: string): Promise<boolean>;
  addSeats(id: string, seats: number): Promise<EventRecord | null>;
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

function mapEventRow(row: EventRow): EventRecord {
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

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

const EVENT_COLUMNS = `id, event_code, name, venue, category, date_time, ticket_price_cents, seats_available, created_at, updated_at`;

/**
 * PostgreSQL repository managing events catalog, multi-criteria search, and atomic seat updates.
 */
export class PostgresEventRepository implements IEventRepository {
  constructor(private readonly pool: Pool) {}

  async create(input: CreateEventRecord): Promise<EventRecord> {
    const result = await this.pool.query<EventRow>(
      `INSERT INTO events (event_code, name, venue, category, date_time, ticket_price_cents, seats_available)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING ${EVENT_COLUMNS}`,
      [
        input.eventCode.trim(),
        input.name.trim(),
        input.venue.trim(),
        input.category,
        input.dateTime,
        input.ticketPriceCents,
        input.seatsAvailable
      ]
    );
    return mapEventRow(result.rows[0]!);
  }

  async findById(id: string): Promise<EventRecord | null> {
    const result = await this.pool.query<EventRow>(
      `SELECT ${EVENT_COLUMNS} FROM events WHERE id = $1`,
      [id]
    );
    const row = result.rows[0];
    return row ? mapEventRow(row) : null;
  }

  async findByEventCode(eventCode: string): Promise<EventRecord | null> {
    const normalized = eventCode.trim().toLowerCase();
    const result = await this.pool.query<EventRow>(
      `SELECT ${EVENT_COLUMNS} FROM events WHERE LOWER(TRIM(event_code)) = $1`,
      [normalized]
    );
    const row = result.rows[0];
    return row ? mapEventRow(row) : null;
  }

  async listUpcoming(options: ListEventsOptions): Promise<PaginatedEvents> {
    const limit = options.limit ?? 50;
    const offset = options.offset ?? 0;
    const whereClause = options.includePast ? '' : 'WHERE date_time > NOW()';

    const countResult = await this.pool.query<{ total: string }>(
      `SELECT COUNT(*)::text AS total FROM events ${whereClause}`
    );
    const rowsResult = await this.pool.query<EventRow>(
      `SELECT ${EVENT_COLUMNS}
       FROM events
       ${whereClause}
       ORDER BY date_time ASC
       LIMIT $1 OFFSET $2`,
      [limit, offset]
    );

    return {
      events: rowsResult.rows.map(mapEventRow),
      total: Number(countResult.rows[0]?.total ?? rowsResult.rows.length)
    };
  }

  async search(criteria: EventSearchCriteria): Promise<PaginatedEvents> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    const addParam = (value: unknown): string => {
      params.push(value);
      return `$${params.length}`;
    };

    if (!criteria.includePast) {
      conditions.push('date_time > NOW()');
    }

    if (criteria.name) {
      const p = addParam(`%${escapeLikePattern(criteria.name)}%`);
      conditions.push(`name ILIKE ${p} ESCAPE '\\'`);
    }

    if (criteria.q) {
      const p = addParam(`%${escapeLikePattern(criteria.q)}%`);
      conditions.push(
        `(name ILIKE ${p} ESCAPE '\\' OR venue ILIKE ${p} ESCAPE '\\' OR event_code ILIKE ${p} ESCAPE '\\')`
      );
    }

    if (criteria.venue) {
      const p = addParam(`%${escapeLikePattern(criteria.venue)}%`);
      conditions.push(`venue ILIKE ${p} ESCAPE '\\'`);
    }

    if (criteria.category) {
      conditions.push(`category = ${addParam(criteria.category)}`);
    }

    if (criteria.startDate) {
      conditions.push(`date_time >= ${addParam(criteria.startDate)}`);
    }

    if (criteria.endDate) {
      conditions.push(`date_time <= ${addParam(criteria.endDate)}`);
    }

    if (criteria.minPrice !== undefined) {
      conditions.push(`ticket_price_cents >= ${addParam(toCents(criteria.minPrice))}`);
    }

    if (criteria.maxPrice !== undefined) {
      conditions.push(`ticket_price_cents <= ${addParam(toCents(criteria.maxPrice))}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const limit = criteria.limit ?? 50;
    const offset = criteria.offset ?? 0;

    const result = await this.pool.query<EventRow & { total_count?: string }>(
      `SELECT ${EVENT_COLUMNS}, COUNT(*) OVER()::text AS total_count
       FROM events
       ${whereClause}
       ORDER BY date_time ASC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    );

    const total = result.rows.length > 0 ? Number(result.rows[0]?.total_count ?? result.rows.length) : 0;
    return {
      events: result.rows.map(mapEventRow),
      total
    };
  }

  async update(id: string, patch: UpdateEventRecord): Promise<EventRecord | null> {
    const sets: string[] = [];
    const params: unknown[] = [];

    const assign = (column: string, value: unknown): void => {
      params.push(value);
      sets.push(`${column} = $${params.length}`);
    };

    if (patch.eventCode !== undefined) assign('event_code', patch.eventCode.trim());
    if (patch.name !== undefined) assign('name', patch.name.trim());
    if (patch.venue !== undefined) assign('venue', patch.venue.trim());
    if (patch.category !== undefined) assign('category', patch.category);
    if (patch.dateTime !== undefined) assign('date_time', patch.dateTime);
    if (patch.ticketPriceCents !== undefined) assign('ticket_price_cents', patch.ticketPriceCents);
    if (patch.seatsAvailable !== undefined) assign('seats_available', patch.seatsAvailable);

    if (sets.length === 0) {
      return this.findById(id);
    }

    sets.push('updated_at = NOW()');
    params.push(id);

    const result = await this.pool.query<EventRow>(
      `UPDATE events
       SET ${sets.join(', ')}
       WHERE id = $${params.length}
       RETURNING ${EVENT_COLUMNS}`,
      params
    );

    const row = result.rows[0];
    return row ? mapEventRow(row) : null;
  }

  async hasBookings(id: string): Promise<boolean> {
    const result = await this.pool.query<{ has_bookings: boolean }>(
      `SELECT EXISTS(SELECT 1 FROM bookings WHERE event_id = $1) AS has_bookings`,
      [id]
    );
    return Boolean(result.rows[0]?.has_bookings);
  }

  async delete(id: string): Promise<boolean> {
    const result = await this.pool.query<{ id: string }>(
      `DELETE FROM events WHERE id = $1 RETURNING id`,
      [id]
    );
    return result.rows.length > 0;
  }

  async addSeats(id: string, seats: number): Promise<EventRecord | null> {
    const result = await this.pool.query<EventRow>(
      `UPDATE events
       SET seats_available = seats_available + $1,
           updated_at = NOW()
       WHERE id = $2
       RETURNING ${EVENT_COLUMNS}`,
      [seats, id]
    );
    const row = result.rows[0];
    return row ? mapEventRow(row) : null;
  }
}
