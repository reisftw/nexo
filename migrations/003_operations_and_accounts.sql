CREATE TABLE IF NOT EXISTS cities(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  state_code text NOT NULL DEFAULT '',
  regional_id uuid REFERENCES regionals(id) ON DELETE SET NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(name,state_code)
);
CREATE INDEX IF NOT EXISTS cities_regional_idx ON cities(regional_id,name);

ALTER TABLE hubsoft_connections ADD COLUMN IF NOT EXISTS service_order_types jsonb NOT NULL DEFAULT '[]';
ALTER TABLE hubsoft_connections ADD COLUMN IF NOT EXISTS initial_sync_from timestamptz;
ALTER TABLE hubsoft_connections ADD COLUMN IF NOT EXISTS orders_endpoint text NOT NULL DEFAULT '/api/service-orders';

CREATE TABLE IF NOT EXISTS service_orders(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  connection_id uuid NOT NULL REFERENCES hubsoft_connections(id) ON DELETE CASCADE,
  external_id text NOT NULL,
  order_type text NOT NULL,
  operation text NOT NULL CHECK(operation IN ('installation','address_change','other')),
  status text NOT NULL DEFAULT 'open',
  city_id uuid REFERENCES cities(id) ON DELETE SET NULL,
  customer_name text,
  scheduled_at timestamptz,
  completed_at timestamptz,
  payload jsonb NOT NULL DEFAULT '{}',
  source_updated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(connection_id,external_id)
);
CREATE INDEX IF NOT EXISTS service_orders_operation_idx ON service_orders(operation,status,scheduled_at DESC);
CREATE INDEX IF NOT EXISTS service_orders_connection_idx ON service_orders(connection_id,source_updated_at DESC);

INSERT INTO permissions(code) VALUES('regionals.manage'),('cities.manage'),('service_orders.view') ON CONFLICT(code) DO NOTHING;
INSERT INTO role_permissions(role_id,permission_id)
SELECT r.id,p.id FROM roles r CROSS JOIN permissions p WHERE r.code='admin' ON CONFLICT DO NOTHING;
