ALTER TABLE protocols ADD COLUMN IF NOT EXISTS service_order_id uuid REFERENCES service_orders(id) ON DELETE SET NULL;
ALTER TABLE protocols ADD COLUMN IF NOT EXISTS client_code text NOT NULL DEFAULT '';
ALTER TABLE protocols ADD COLUMN IF NOT EXISTS customer_name text NOT NULL DEFAULT '';
ALTER TABLE protocols ADD COLUMN IF NOT EXISTS city_id uuid REFERENCES cities(id) ON DELETE SET NULL;
ALTER TABLE protocols ADD COLUMN IF NOT EXISTS source_close_reason text NOT NULL DEFAULT '';
ALTER TABLE protocols ADD COLUMN IF NOT EXISTS validated_reason text NOT NULL DEFAULT '';
ALTER TABLE protocols ADD COLUMN IF NOT EXISTS root_cause text NOT NULL DEFAULT '';
ALTER TABLE protocols ADD COLUMN IF NOT EXISTS responsible_area text NOT NULL DEFAULT '';
ALTER TABLE protocols ADD COLUMN IF NOT EXISTS corrective_action text NOT NULL DEFAULT '';
ALTER TABLE protocols ADD COLUMN IF NOT EXISTS assigned_to uuid REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE protocols ADD COLUMN IF NOT EXISTS sla_due_at timestamptz;
ALTER TABLE protocols DROP CONSTRAINT IF EXISTS protocols_status_check;
ALTER TABLE protocols ADD CONSTRAINT protocols_status_check CHECK(status IN('new','triage','analysis','awaiting_regional','awaiting_evidence','awaiting_documentation','awaiting_project','in_progress','homologation','ready_for_reschedule','installed_confirmed','unfeasible','redirected','open','blocked','done','cancelled'));
CREATE UNIQUE INDEX IF NOT EXISTS protocols_service_order_unique ON protocols(service_order_id) WHERE service_order_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS protocols_queue_idx ON protocols(status,priority,updated_at DESC);
CREATE INDEX IF NOT EXISTS protocols_search_idx ON protocols(client_code,customer_name);
CREATE SEQUENCE IF NOT EXISTS nexo_protocol_seq START 1;
CREATE TABLE IF NOT EXISTS protocol_comments(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  protocol_id uuid NOT NULL REFERENCES protocols(id) ON DELETE CASCADE,
  author_id uuid REFERENCES users(id) ON DELETE SET NULL,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS protocol_comments_idx ON protocol_comments(protocol_id,created_at DESC);
