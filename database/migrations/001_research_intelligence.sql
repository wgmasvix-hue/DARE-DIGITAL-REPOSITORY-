-- DARE research workspace schema. DSpace remains authoritative for identity/content.
-- No passwords or DSpace credentials are stored here.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TABLE IF NOT EXISTS dare_research_users (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 dspace_uuid TEXT UNIQUE,
 dspace_email TEXT,
 display_name TEXT,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 CHECK (dspace_uuid IS NULL OR length(trim(dspace_uuid))>0)
);
CREATE TABLE IF NOT EXISTS research_projects (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 owner_id UUID NOT NULL REFERENCES dare_research_users(id) ON DELETE CASCADE,
 title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 200),
 research_question TEXT, discipline TEXT,
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','archived','deleted')),
 settings JSONB NOT NULL DEFAULT '{}'::jsonb,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS research_projects_owner_updated_idx ON research_projects(owner_id,updated_at DESC);
CREATE TABLE IF NOT EXISTS research_conversations (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 project_id UUID NOT NULL REFERENCES research_projects(id) ON DELETE CASCADE,
 title TEXT NOT NULL DEFAULT 'New research conversation',
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS research_conversations_project_updated_idx ON research_conversations(project_id,updated_at DESC);
CREATE TABLE IF NOT EXISTS research_messages (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 conversation_id UUID NOT NULL REFERENCES research_conversations(id) ON DELETE CASCADE,
 role TEXT NOT NULL CHECK(role IN ('user','assistant','system')),
 content TEXT NOT NULL, model_provider TEXT, model_name TEXT,
 evidence_level TEXT CHECK(evidence_level IS NULL OR evidence_level IN ('none','metadata-only','metadata-and-abstract-excerpts','full-text')),
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS research_messages_conversation_created_idx ON research_messages(conversation_id,created_at);
CREATE TABLE IF NOT EXISTS research_message_sources (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 message_id UUID NOT NULL REFERENCES research_messages(id) ON DELETE CASCADE,
 source_key TEXT NOT NULL, title TEXT NOT NULL, source_url TEXT NOT NULL CHECK(source_url ~ '^https?://'),
 doi TEXT, authors JSONB NOT NULL DEFAULT '[]'::jsonb, publication_year TEXT, provider TEXT,
 rights_statement TEXT, excerpt TEXT, metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(), UNIQUE(message_id,source_key)
);
CREATE INDEX IF NOT EXISTS research_message_sources_doi_idx ON research_message_sources(doi) WHERE doi IS NOT NULL;
CREATE TABLE IF NOT EXISTS research_usage_events (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id UUID REFERENCES dare_research_users(id) ON DELETE SET NULL,
 project_id UUID REFERENCES research_projects(id) ON DELETE SET NULL,
 provider TEXT NOT NULL, model TEXT NOT NULL, operation TEXT NOT NULL,
 input_tokens INTEGER CHECK(input_tokens IS NULL OR input_tokens>=0),
 output_tokens INTEGER CHECK(output_tokens IS NULL OR output_tokens>=0),
 estimated_cost_usd NUMERIC(14,6) CHECK(estimated_cost_usd IS NULL OR estimated_cost_usd>=0),
 request_key TEXT UNIQUE,
 status TEXT NOT NULL CHECK(status IN ('succeeded','failed','rate_limited')),
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS research_usage_user_created_idx ON research_usage_events(user_id,created_at DESC);
CREATE TABLE IF NOT EXISTS research_entitlements (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id UUID NOT NULL REFERENCES dare_research_users(id) ON DELETE CASCADE,
 product_code TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('trial','active','grace','expired','suspended')),
 starts_at TIMESTAMPTZ, ends_at TIMESTAMPTZ,
 limits JSONB NOT NULL DEFAULT '{}'::jsonb, source TEXT NOT NULL DEFAULT 'manual',
 external_reference TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 UNIQUE(user_id,product_code,external_reference)
);
CREATE INDEX IF NOT EXISTS research_entitlements_user_status_idx ON research_entitlements(user_id,status);
COMMIT;
-- Apply with a dedicated DB role. Keep PostgreSQL private. Add verified DSpace-token
-- authentication and row-level security before exposing persistence endpoints.
