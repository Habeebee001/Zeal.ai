-- Run as a database owner, then restrict this table to the backend database role.
-- It contains counters only, never prompts or responses.
CREATE TABLE IF NOT EXISTS zeal_daily_quotas (
  day date NOT NULL,
  scope text NOT NULL,
  subject text NOT NULL,
  requests integer NOT NULL CHECK (requests >= 0),
  PRIMARY KEY (day, scope, subject)
);
-- Prevent direct access through Supabase's public Data API. The backend must use
-- a server-only database role with the required table permissions.
ALTER TABLE zeal_daily_quotas ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE zeal_daily_quotas FROM PUBLIC, anon, authenticated;
