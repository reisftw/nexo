ALTER TABLE protocols ADD COLUMN IF NOT EXISTS operation_type text NOT NULL DEFAULT '';
ALTER TABLE protocols ADD COLUMN IF NOT EXISTS demand_type text NOT NULL DEFAULT '';
ALTER TABLE protocols ADD COLUMN IF NOT EXISTS evidence jsonb NOT NULL DEFAULT '[]';
ALTER TABLE protocols ADD COLUMN IF NOT EXISTS team_name text NOT NULL DEFAULT '';
ALTER TABLE protocols ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE requests ADD COLUMN IF NOT EXISTS protocol_id uuid REFERENCES protocols(id) ON DELETE SET NULL;
ALTER TABLE requests ADD COLUMN IF NOT EXISTS service_order_id uuid REFERENCES service_orders(id) ON DELETE SET NULL;
ALTER TABLE requests ADD COLUMN IF NOT EXISTS team_name text NOT NULL DEFAULT '';
ALTER TABLE requests ADD COLUMN IF NOT EXISTS evidence jsonb NOT NULL DEFAULT '[]';
ALTER TABLE requests ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE communications ADD COLUMN IF NOT EXISTS recipient_id uuid REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE communications ADD COLUMN IF NOT EXISTS regional_id uuid REFERENCES regionals(id) ON DELETE SET NULL;
ALTER TABLE communications ADD COLUMN IF NOT EXISTS team_name text NOT NULL DEFAULT '';
ALTER TABLE communications ADD COLUMN IF NOT EXISTS priority text NOT NULL DEFAULT 'normal';
ALTER TABLE communications ADD COLUMN IF NOT EXISTS evidence jsonb NOT NULL DEFAULT '[]';
ALTER TABLE communications ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS requests_regional_status_idx ON requests(regional_id,status,created_at DESC);
CREATE INDEX IF NOT EXISTS communications_regional_status_idx ON communications(regional_id,status,created_at DESC);
CREATE INDEX IF NOT EXISTS protocols_operation_idx ON protocols(operation_type,demand_type,created_at DESC);
