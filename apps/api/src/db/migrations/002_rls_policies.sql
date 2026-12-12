-- Harden Supabase PostgREST exposure by enabling Row Level Security on all tables
-- with zero anonymous or authenticated direct table write policies.
-- The Express REST API connects with backend database credentials and enforces
-- business rules, JWT authorization, and transactional seat invariants.

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON TABLE users, events, bookings FROM anon;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON TABLE users, events, bookings FROM authenticated;
  END IF;
END
$$;
