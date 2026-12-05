# DARE — Digital Academic Repository & Education

DARE is an African research and knowledge platform. The digital library and source-discovery services provide the knowledge layer; the Research Assistant is the first AI-powered research workflow.

## Current architecture
- Web/API: Vercel static frontend with serverless API routes.
- Repository: DSpace 10.1 on a separately managed Linux VPS.
- AI provider: Groq, called server-side only.
- Discovery: OpenAlex, AfricArXiv, Zenodo, DataCite, Crossref and registered DSpace repositories.
- Database: PostgreSQL schema for DARE research workspaces and usage; DSpace remains authoritative for repository identity and content.
- Source control: GitHub branches and pull requests.

## Repository map
- `index.html`: current DARE Digital Library frontend.
- `api/`: Vercel serverless API routes.
- `data/`: curated/harvested discovery catalogues.
- `scripts/`: metadata harvesting jobs.
- `deploy/dspace-10.1/`: DSpace 10.1 VPS bootstrap.
- `database/migrations/`: DARE application database migrations.
- `docs/`: architecture and operational documentation.
- `tests/`: automated tests.

## Research Assistant
See [docs/RESEARCH-ASSISTANT.md](docs/RESEARCH-ASSISTANT.md). See [docs/LAUNCH-CHECKLIST.md](docs/LAUNCH-CHECKLIST.md) for verified Preview status and remaining owner actions. The first endpoint retrieves metadata/abstract excerpts from shared federated-discovery services, asks Groq for a cited synthesis, validates citation markers against returned source IDs, and returns the evidence records. When Groq is not configured, the endpoint falls back to discovery-only mode and returns source records without generating AI conclusions. It is not full-text RAG and is not ready for public paid use until authentication, rate limiting, usage accounting and privacy controls are implemented.

## Local checks
Node.js 20+: `npm test`. Unit tests require no API key.

## Vercel environment
- `DARE_RESEARCH_ASSISTANT_ENABLED`: must be `true` to serve requests; disabled by default until authentication and rate limiting are ready.\n- `GROQ_API_KEY`: secret.
- `GROQ_MODEL`: optional; default `openai/gpt-oss-20b`.
- `DARE_APP_URL`: canonical HTTPS application origin.
- `DARE_DSPACE_REPOSITORIES`: optional JSON array of DSpace REST connectors.

Never commit secrets or expose provider keys in browser code. Preserve source provenance and item-level rights: metadata discovery is not permission to redistribute full text.
