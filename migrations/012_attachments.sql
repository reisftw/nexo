CREATE TABLE IF NOT EXISTS operational_attachments(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type text NOT NULL CHECK(entity_type IN ('protocol','request','communication')),
  entity_id uuid NOT NULL,
  original_name text NOT NULL,
  mime_type text NOT NULL,
  size_bytes integer NOT NULL CHECK(size_bytes > 0),
  storage_key text NOT NULL UNIQUE,
  uploaded_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS operational_attachments_entity_idx ON operational_attachments(entity_type,entity_id,created_at DESC);
