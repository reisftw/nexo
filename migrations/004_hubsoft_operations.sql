ALTER TABLE hubsoft_connections ADD COLUMN IF NOT EXISTS credential_ciphertext text NOT NULL DEFAULT '';
ALTER TABLE hubsoft_connections ADD COLUMN IF NOT EXISTS initial_sync_completed_at timestamptz;
ALTER TABLE hubsoft_connections ADD COLUMN IF NOT EXISTS sync_cursor_at timestamptz;

ALTER TABLE service_orders ADD COLUMN IF NOT EXISTS client_code text;
ALTER TABLE service_orders ADD COLUMN IF NOT EXISTS responsible_name text;
ALTER TABLE service_orders ADD COLUMN IF NOT EXISTS responsible_email text;
ALTER TABLE service_orders ADD COLUMN IF NOT EXISTS source_created_at timestamptz;
ALTER TABLE service_orders ADD COLUMN IF NOT EXISTS source_closed_at timestamptz;
ALTER TABLE service_orders ADD COLUMN IF NOT EXISTS close_reason text;
ALTER TABLE service_orders ADD COLUMN IF NOT EXISTS source_city text;
ALTER TABLE service_orders ADD COLUMN IF NOT EXISTS source_regional text;

CREATE TABLE IF NOT EXISTS hubsoft_order_types(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  connection_id uuid NOT NULL REFERENCES hubsoft_connections(id) ON DELETE CASCADE,
  external_id text NOT NULL,
  name text NOT NULL,
  selected boolean NOT NULL DEFAULT false,
  operation text NOT NULL DEFAULT 'other' CHECK(operation IN ('installation','address_change','other')),
  source_payload jsonb NOT NULL DEFAULT '{}',
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(connection_id,external_id)
);
CREATE INDEX IF NOT EXISTS hubsoft_order_types_connection_idx ON hubsoft_order_types(connection_id,selected,name);

CREATE TABLE IF NOT EXISTS regional_responsibles(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  regional_id uuid NOT NULL REFERENCES regionals(id) ON DELETE CASCADE,
  name text NOT NULL,
  email text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  role text NOT NULL DEFAULT 'responsible',
  active boolean NOT NULL DEFAULT true,
  source_payload jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(regional_id,name,email)
);
CREATE INDEX IF NOT EXISTS regional_responsibles_regional_idx ON regional_responsibles(regional_id,active,name);

CREATE TABLE IF NOT EXISTS hubsoft_sync_runs(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  connection_id uuid NOT NULL REFERENCES hubsoft_connections(id) ON DELETE CASCADE,
  mode text NOT NULL CHECK(mode IN ('initial','incremental','manual')),
  window_start timestamptz NOT NULL,
  window_end timestamptz NOT NULL,
  status text NOT NULL CHECK(status IN ('running','completed','failed')),
  imported_count integer NOT NULL DEFAULT 0,
  error_message text,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);
ALTER TABLE hubsoft_sync_runs ADD COLUMN IF NOT EXISTS error_message text;
CREATE INDEX IF NOT EXISTS hubsoft_sync_runs_connection_idx ON hubsoft_sync_runs(connection_id,started_at DESC);
CREATE INDEX IF NOT EXISTS service_orders_completed_idx ON service_orders(completed_at DESC,status);
CREATE INDEX IF NOT EXISTS service_orders_city_idx ON service_orders(city_id,completed_at DESC);
