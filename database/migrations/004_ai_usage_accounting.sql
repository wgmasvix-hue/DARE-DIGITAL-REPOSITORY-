-- Per-user daily AI request accounting and hard quota enforcement.
-- Apply after migrations 001 and 003.
BEGIN;
CREATE TABLE IF NOT EXISTS dare_ai_daily_usage (
  user_id UUID NOT NULL REFERENCES dare_research_users(id) ON DELETE CASCADE,
  feature TEXT NOT NULL CHECK (feature IN ('research_assistant')),
  usage_date DATE NOT NULL DEFAULT CURRENT_DATE,
  requests INTEGER NOT NULL DEFAULT 0 CHECK (requests >= 0),
  tokens_used BIGINT NOT NULL DEFAULT 0 CHECK (tokens_used >= 0),
  input_tokens BIGINT NOT NULL DEFAULT 0 CHECK (input_tokens >= 0),
  output_tokens BIGINT NOT NULL DEFAULT 0 CHECK (output_tokens >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, feature, usage_date)
);
CREATE INDEX IF NOT EXISTS dare_ai_daily_usage_date_idx
  ON dare_ai_daily_usage(usage_date, feature);
COMMIT;
