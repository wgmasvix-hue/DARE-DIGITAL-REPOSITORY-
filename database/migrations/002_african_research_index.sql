-- DARE African Research Index: scalable metadata catalogue.
-- Keep source metadata and item-level rights/provenance. Never mirror full text here.
BEGIN;
CREATE TABLE IF NOT EXISTS dare_research_records (
  record_key TEXT PRIMARY KEY,
  source TEXT NOT NULL,
  source_record_id TEXT NOT NULL,
  doi TEXT,
  doi_normalized TEXT,
  title TEXT NOT NULL,
  abstract TEXT NOT NULL DEFAULT '',
  publication_year INTEGER,
  work_type TEXT,
  language TEXT,
  authors JSONB NOT NULL DEFAULT '[]'::jsonb,
  institutions JSONB NOT NULL DEFAULT '[]'::jsonb,
  countries TEXT[] NOT NULL DEFAULT '{}',
  topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  source_name TEXT,
  source_url TEXT NOT NULL,
  open_access BOOLEAN,
  oa_status TEXT,
  licence TEXT,
  version TEXT,
  cited_by_count INTEGER NOT NULL DEFAULT 0,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  first_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  source_updated_at TIMESTAMPTZ,
  CONSTRAINT dare_research_records_source_id_unique UNIQUE(source,source_record_id)
);
CREATE INDEX IF NOT EXISTS dare_research_records_year_idx ON dare_research_records(publication_year DESC);
CREATE INDEX IF NOT EXISTS dare_research_records_countries_gin ON dare_research_records USING GIN(countries);
CREATE INDEX IF NOT EXISTS dare_research_records_authors_gin ON dare_research_records USING GIN(authors);
CREATE INDEX IF NOT EXISTS dare_research_records_topics_gin ON dare_research_records USING GIN(topics);
CREATE INDEX IF NOT EXISTS dare_research_records_metadata_gin ON dare_research_records USING GIN(metadata);
CREATE INDEX IF NOT EXISTS dare_research_records_doi_idx ON dare_research_records(doi_normalized) WHERE doi_normalized IS NOT NULL;
CREATE INDEX IF NOT EXISTS dare_research_records_search_idx ON dare_research_records USING GIN
  (to_tsvector('simple', coalesce(title,'') || ' ' || coalesce(abstract,'')));
CREATE TABLE IF NOT EXISTS dare_harvest_partitions (
  source TEXT NOT NULL,
  partition_key TEXT NOT NULL,
  cursor TEXT,
  pages_completed BIGINT NOT NULL DEFAULT 0,
  records_seen BIGINT NOT NULL DEFAULT 0,
  records_inserted BIGINT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','running','complete','failed')),
  last_error TEXT,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY(source,partition_key)
);
CREATE INDEX IF NOT EXISTS dare_harvest_partitions_status_idx ON dare_harvest_partitions(source,status);
CREATE TABLE IF NOT EXISTS dare_harvest_events (
  id BIGSERIAL PRIMARY KEY,
  source TEXT NOT NULL,
  partition_key TEXT NOT NULL,
  page_number BIGINT NOT NULL,
  records_seen INTEGER NOT NULL,
  records_upserted INTEGER NOT NULL,
  elapsed_ms INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(source,partition_key,page_number)
);
CREATE INDEX IF NOT EXISTS dare_harvest_events_created_idx ON dare_harvest_events(created_at DESC);
COMMIT;
