# DARE African Research Index — 10 million record programme

## Objective

Build a searchable, deduplicated index of at least 10,000,000 scholarly and research records with an African connection. The target means **metadata records**, not 10 million locally stored PDFs. DARE links readers to the originating repository, DOI landing page or publisher and shows the item's own access and rights information.

## Definition of an African record

A record qualifies when one or more of the following are evidenced by source metadata:

1. At least one author affiliation is in an African country.
2. The work is about Africa, an African country, African communities, environments, economies or institutions.
3. The record is deposited in an African institutional or subject repository.
4. The dataset was produced by an African institution or has African geographic coverage.

Keep the evidence type on each record. Do not label a work “African research” solely because a broad search query matched it. Search relevance and geographic provenance are separate facets.

## Source strategy

| Source | Role | Ingestion approach |
|---|---|---|
| OpenAlex | Primary broad scholarly backbone; works, authors, institutions, topics and country affiliations | Country-partitioned cursor API; use snapshots/bulk data for sustained full-scale refresh |
| OpenAIRE Graph | Aggregated European and global repository/publication graph, projects and organisations | Cursor API; respect API limits and terms |
| Crossref | DOI metadata, funders, references, licences and abstracts where deposited | Incremental date partitions and polite pool |
| DataCite | Datasets, software, theses and other DOI-registered research outputs | Cursor pagination; include affiliation metadata |
| African DSpace/OAI-PMH repositories | Institutional theses, articles, reports and local scholarship | Registry-driven OAI-PMH Identify/ListSets/ListRecords; checkpoint by repository and resumption token |
| Zenodo and AfricArXiv | Open research outputs, preprints, data and software | API pagination; repository/community provenance |
| openAFRICA and national open-data portals | African datasets and public-sector evidence | Separate dataset collection and licence-aware metadata ingestion |
| AJOL and other African journal platforms | African-published journal content | Integrate only through documented feeds/APIs or permitted metadata harvesting |

Sources are not all “African-only”. Global sources must be filtered by affiliation, topic, repository location or explicit geographic evidence and must retain that evidence.

## Current implementation in this branch

- `scripts/ingest_openalex_africa.py` streams OpenAlex works by 54 African country partitions.
- Cursor checkpoints are stored in PostgreSQL, not Git.
- Each batch upserts into `dare_research_records`; repeated records from multiple African affiliations merge their country tags.
- `dare_harvest_partitions` records cursor, page counts, run state and errors; failed partitions can resume.
- `dare_harvest_events` records page-level ingestion metrics.
- `database/migrations/002_african_research_index.sql` creates the catalogue and indexes.
- GitHub Actions ingestion is manual and requires an explicit confirmation phrase and the `DARE_INDEX_DATABASE_URL` secret. It is not scheduled by default.

## Safe launch sequence

1. Provision a dedicated PostgreSQL database with adequate storage, backups and private networking. Do not point a large ingestion job at the existing DSpace database.
2. Apply migration `002_african_research_index.sql` using a migration/owner role.
3. Create a least-privilege ingestion role with INSERT/UPDATE/SELECT on the index and checkpoint tables only.
4. Add GitHub secret `DARE_INDEX_DATABASE_URL` (TLS required) and optional `OPENALEX_API_KEY`, `OPENALEX_MAILTO`.
5. Test one country partition (for example Zimbabwe) in a staging database; verify row counts, country attribution, cursor resume, duplicates and backup restore.
6. Run the full African country import in batches. The workflow can be re-run safely; completed country partitions are skipped and failed partitions resume from the last committed cursor.
7. Add OpenAIRE, Crossref, DataCite and repository OAI-PMH connectors as separate ingestion adapters using the same normalisation and provenance model.
8. Add a read-only DARE search API over this index; never expose the ingestion database credential to Vercel client code.

## Quality and governance gates

- Canonical identity: DOI where available, source-native identifier always retained. Cross-source DOI merging must preserve all source provenance, not discard source records.
- Store the original landing URL and source identifier for every item.
- Keep author and institution identifiers (ORCID, ROR, OpenAlex IDs) where provided.
- Preserve source-provided licence and open-access status. Missing rights are “unknown”, not open.
- Metadata licence does not grant rights to the underlying abstract, article, image or dataset file. Abstract display must follow source terms and the applicable rights basis.
- Do not bulk-download PDFs by default. Fetch full text only from explicitly permitted open-access locations and retain licence, version and provenance.
- Mark retracted/corrected works when the source exposes that status.
- Provide duplicate, stale-record, missing-affiliation and broken-link monitoring.
- Display African relevance basis: author affiliation, repository, dataset geography or topic relevance.
- Use rate limits, backoff, contact details and source-specific terms. Never bypass access controls or scrape blocked endpoints.

## Scale reality

The 10-million target is an acceptance threshold, not a claim about the current catalogue. This first connector is the beginning of the ingestion pipeline, not proof that ten million have already been imported. Runtime, API quotas, storage and indexing costs must be measured on the staging database before setting an ETA. GitHub Actions is suitable for controlled tests; a dedicated VPS/worker is the preferred long-running ingestion environment at full scale.

## Useful references

- OpenAlex filtering and country affiliations: https://help.openalex.org/api/filtering/ and https://help.openalex.org/data/countries/
- OpenAIRE Graph API and cursor paging: https://graph.openaire.eu/docs/apis/graph-api/ and https://graph.openaire.eu/docs/apis/graph-api/paging/
- Crossref REST API and filters: https://www.crossref.org/documentation/retrieve-metadata/rest-api
- DataCite API queries: https://support.datacite.org/docs/api-queries
