CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 1),
  email TEXT NOT NULL CHECK (char_length(trim(email)) >= 3),
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower
  ON users (LOWER(TRIM(email)));

CREATE TABLE IF NOT EXISTS events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_code TEXT NOT NULL CHECK (char_length(trim(event_code)) >= 1),
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 1),
  venue TEXT NOT NULL CHECK (char_length(trim(venue)) >= 1),
  category TEXT NOT NULL CHECK (category IN ('concert', 'conference', 'sports', 'theatre')),
  date_time TIMESTAMPTZ NOT NULL,
  ticket_price_cents INTEGER NOT NULL CHECK (ticket_price_cents >= 0),
  seats_available INTEGER NOT NULL CHECK (seats_available >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_events_code_lower
  ON events (LOWER(TRIM(event_code)));

CREATE INDEX IF NOT EXISTS idx_events_date_time
  ON events (date_time);

CREATE INDEX IF NOT EXISTS idx_events_category_date
  ON events (category, date_time);

CREATE INDEX IF NOT EXISTS idx_events_price
  ON events (ticket_price_cents);

CREATE TABLE IF NOT EXISTS bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE RESTRICT,
  tickets INTEGER NOT NULL CHECK (tickets >= 1),
  total_price_cents INTEGER NOT NULL CHECK (total_price_cents >= 0),
  status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
  booked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  cancelled_at TIMESTAMPTZ NULL
);

CREATE INDEX IF NOT EXISTS idx_bookings_user_booked_at
  ON bookings (user_id, booked_at DESC);

CREATE INDEX IF NOT EXISTS idx_bookings_event_status
  ON bookings (event_id, status);
