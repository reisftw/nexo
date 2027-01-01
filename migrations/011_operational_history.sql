CREATE TABLE IF NOT EXISTS communication_replies(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  communication_id uuid NOT NULL REFERENCES communications(id) ON DELETE CASCADE,
  author_id uuid REFERENCES users(id) ON DELETE SET NULL,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS communication_replies_idx ON communication_replies(communication_id,created_at DESC);
CREATE TABLE IF NOT EXISTS request_events(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES users(id) ON DELETE SET NULL,
  event_type text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS request_events_idx ON request_events(request_id,created_at DESC);
ALTER TABLE requests ADD COLUMN IF NOT EXISTS title text NOT NULL DEFAULT '';
UPDATE requests SET title=request_type WHERE title='' AND request_type<>'';
