ALTER TABLE regionals ADD COLUMN IF NOT EXISTS delivery_team text NOT NULL DEFAULT '';
ALTER TABLE regionals ADD COLUMN IF NOT EXISTS field_team text NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone text NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS job_title text NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS city text NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS notes text NOT NULL DEFAULT '';
ALTER TABLE regional_responsibles ADD COLUMN IF NOT EXISTS team_type text NOT NULL DEFAULT 'field';
CREATE INDEX IF NOT EXISTS regional_responsibles_team_idx ON regional_responsibles(regional_id,team_type,active);
