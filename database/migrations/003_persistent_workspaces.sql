-- DARE persistent academic workspace. DSpace remains authoritative for identity.
-- Apply after 001_research_intelligence.sql. PostgreSQL must remain private.
BEGIN;

CREATE TABLE IF NOT EXISTS dare_user_profiles (
  user_id UUID PRIMARY KEY REFERENCES dare_research_users(id) ON DELETE CASCADE,
  preferred_name TEXT,
  institution_name TEXT,
  discipline TEXT,
  locale TEXT NOT NULL DEFAULT 'en',
  preferences JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS dare_workspace_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES dare_research_users(id) ON DELETE CASCADE,
  project_id UUID REFERENCES research_projects(id) ON DELETE SET NULL,
  title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 500),
  description TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','in_progress','done','archived')),
  due_at TIMESTAMPTZ,
  position INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS dare_workspace_tasks_owner_idx ON dare_workspace_tasks(owner_id,status,due_at);

CREATE TABLE IF NOT EXISTS dare_workspace_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES dare_research_users(id) ON DELETE CASCADE,
  project_id UUID REFERENCES research_projects(id) ON DELETE SET NULL,
  title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 300),
  body TEXT NOT NULL CHECK(length(body)<=50000),
  note_type TEXT NOT NULL DEFAULT 'research' CHECK(note_type IN ('research','idea','reading','meeting','draft')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS dare_workspace_notes_owner_updated_idx ON dare_workspace_notes(owner_id,updated_at DESC);

CREATE TABLE IF NOT EXISTS dare_saved_resources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES dare_research_users(id) ON DELETE CASCADE,
  project_id UUID REFERENCES research_projects(id) ON DELETE SET NULL,
  source_key TEXT,
  title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 1000),
  resource_url TEXT NOT NULL CHECK(resource_url ~ '^https?://'),
  doi TEXT,
  authors JSONB NOT NULL DEFAULT '[]'::jsonb,
  publication_year TEXT,
  provider TEXT,
  resource_type TEXT,
  rights_statement TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  saved_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(owner_id,resource_url)
);
CREATE INDEX IF NOT EXISTS dare_saved_resources_owner_saved_idx ON dare_saved_resources(owner_id,saved_at DESC);

CREATE TABLE IF NOT EXISTS dare_reading_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES dare_research_users(id) ON DELETE CASCADE,
  resource_id UUID REFERENCES dare_saved_resources(id) ON DELETE CASCADE,
  resource_url TEXT NOT NULL CHECK(resource_url ~ '^https?://'),
  progress_percent NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK(progress_percent BETWEEN 0 AND 100),
  last_location JSONB NOT NULL DEFAULT '{}'::jsonb,
  last_read_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(owner_id,resource_url)
);
CREATE INDEX IF NOT EXISTS dare_reading_progress_owner_idx ON dare_reading_progress(owner_id,last_read_at DESC);

CREATE TABLE IF NOT EXISTS dare_citation_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES dare_research_users(id) ON DELETE CASCADE,
  project_id UUID REFERENCES research_projects(id) ON DELETE SET NULL,
  style TEXT NOT NULL DEFAULT 'apa7',
  citation JSONB NOT NULL,
  source_url TEXT CHECK(source_url IS NULL OR source_url ~ '^https?://'),
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS dare_citations_owner_idx ON dare_citation_records(owner_id,updated_at DESC);

CREATE TABLE IF NOT EXISTS dare_institutions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE CHECK(slug ~ '^[a-z0-9][a-z0-9-]{1,62}$'),
  name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 2 AND 200),
  portal_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','active','suspended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS dare_institution_memberships (
  institution_id UUID NOT NULL REFERENCES dare_institutions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES dare_research_users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK(role IN ('institution_admin','librarian','researcher','student')),
  status TEXT NOT NULL DEFAULT 'invited' CHECK(status IN ('invited','active','suspended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY(institution_id,user_id)
);
CREATE INDEX IF NOT EXISTS dare_memberships_user_idx ON dare_institution_memberships(user_id,status);

CREATE TABLE IF NOT EXISTS dare_workspace_audit_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES dare_research_users(id) ON DELETE SET NULL,
  institution_id UUID REFERENCES dare_institutions(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL,
  resource_type TEXT,
  resource_id UUID,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS dare_workspace_audit_user_idx ON dare_workspace_audit_events(user_id,created_at DESC);

COMMIT;
