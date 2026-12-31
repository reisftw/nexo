-- REVO is an operational read-only source. NEXO owns these imported copies.
ALTER TABLE regionals ADD COLUMN IF NOT EXISTS source_id text;
ALTER TABLE regionals ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE regionals ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE regionals ADD COLUMN IF NOT EXISTS source_system text NOT NULL DEFAULT 'local';
ALTER TABLE regionals ADD COLUMN IF NOT EXISTS state_code text NOT NULL DEFAULT '';
ALTER TABLE regionals ADD COLUMN IF NOT EXISTS source_updated_at timestamptz;
ALTER TABLE regionals ADD COLUMN IF NOT EXISTS manual_override boolean NOT NULL DEFAULT false;
ALTER TABLE cities ADD COLUMN IF NOT EXISTS source_id text;
ALTER TABLE cities ADD COLUMN IF NOT EXISTS source_system text NOT NULL DEFAULT 'local';
ALTER TABLE cities ADD COLUMN IF NOT EXISTS normalized_name text NOT NULL DEFAULT '';
ALTER TABLE cities ADD COLUMN IF NOT EXISTS source_updated_at timestamptz;
ALTER TABLE cities ADD COLUMN IF NOT EXISTS manual_override boolean NOT NULL DEFAULT false;
ALTER TABLE regional_responsibles ADD COLUMN IF NOT EXISTS source_id text;
ALTER TABLE regional_responsibles ADD COLUMN IF NOT EXISTS source_system text NOT NULL DEFAULT 'local';
ALTER TABLE regional_responsibles ADD COLUMN IF NOT EXISTS team_type text NOT NULL DEFAULT 'field_service';
ALTER TABLE regional_responsibles ADD COLUMN IF NOT EXISTS source_updated_at timestamptz;
ALTER TABLE regional_responsibles ADD COLUMN IF NOT EXISTS manual_override boolean NOT NULL DEFAULT false;
ALTER TABLE service_orders ADD COLUMN IF NOT EXISTS city_resolution_source text;
ALTER TABLE service_orders ADD COLUMN IF NOT EXISTS regional_resolution_source text;

CREATE UNIQUE INDEX IF NOT EXISTS regionals_source_id_idx
  ON regionals(source_system, source_id) WHERE source_id IS NOT NULL AND source_id <> '';
CREATE UNIQUE INDEX IF NOT EXISTS cities_source_id_idx
  ON cities(source_system, source_id) WHERE source_id IS NOT NULL AND source_id <> '';
CREATE UNIQUE INDEX IF NOT EXISTS regional_responsibles_source_id_idx
  ON regional_responsibles(source_system, source_id) WHERE source_id IS NOT NULL AND source_id <> '';
CREATE INDEX IF NOT EXISTS cities_normalized_name_idx ON cities(normalized_name, state_code);

CREATE TABLE IF NOT EXISTS regional_sync_runs(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_system text NOT NULL DEFAULT 'revo',
  status text NOT NULL CHECK(status IN ('running','completed','failed')),
  regionals_imported integer NOT NULL DEFAULT 0,
  cities_imported integer NOT NULL DEFAULT 0,
  responsibles_imported integer NOT NULL DEFAULT 0,
  orders_relinked integer NOT NULL DEFAULT 0,
  unresolved_count integer NOT NULL DEFAULT 0,
  conflict_count integer NOT NULL DEFAULT 0,
  error_message text,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);
CREATE INDEX IF NOT EXISTS regional_sync_runs_started_idx ON regional_sync_runs(started_at DESC);

CREATE TABLE IF NOT EXISTS regional_resolution_issues(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK(kind IN ('unknown_city','ambiguous_city','unknown_regional','order_without_city')),
  raw_city text NOT NULL DEFAULT '',
  raw_state text NOT NULL DEFAULT '',
  raw_regional text NOT NULL DEFAULT '',
  normalized_key text NOT NULL,
  occurrences integer NOT NULL DEFAULT 1,
  sample_order_ids jsonb NOT NULL DEFAULT '[]',
  candidate_city_id uuid REFERENCES cities(id) ON DELETE SET NULL,
  candidate_regional_id uuid REFERENCES regionals(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','resolved','ignored')),
  first_seen timestamptz NOT NULL DEFAULT now(),
  last_seen timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  resolved_by uuid REFERENCES users(id) ON DELETE SET NULL,
  UNIQUE(kind, normalized_key, status)
);
CREATE INDEX IF NOT EXISTS regional_resolution_issues_status_idx ON regional_resolution_issues(status,last_seen DESC);

CREATE TABLE IF NOT EXISTS regional_city_aliases(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  alias text NOT NULL,
  normalized_alias text NOT NULL UNIQUE,
  city_id uuid NOT NULL REFERENCES cities(id) ON DELETE CASCADE,
  source text NOT NULL DEFAULT 'manual',
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
