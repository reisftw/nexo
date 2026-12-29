ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_secret_ciphertext text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_enrolled_at timestamptz;
ALTER TABLE users ADD COLUMN IF NOT EXISTS mfa_reset_required boolean NOT NULL DEFAULT true;
CREATE TABLE IF NOT EXISTS mfa_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  kind text NOT NULL CHECK(kind IN ('enroll','login','recovery')),
  secret_ciphertext text,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS mfa_challenges_active_idx ON mfa_challenges(token_hash) WHERE consumed_at IS NULL;
CREATE TABLE IF NOT EXISTS app_settings (
  setting_key text PRIMARY KEY,
  setting_value jsonb NOT NULL DEFAULT '{}',
  updated_by uuid REFERENCES users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO app_settings(setting_key, setting_value) VALUES ('google_login', '{"enabled":false,"allowed_domain":""}') ON CONFLICT(setting_key) DO NOTHING;
