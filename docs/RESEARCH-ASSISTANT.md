# DARE Research Assistant — v1 engineering specification

## Scope
This increment adds a server-side Groq-backed endpoint, evidence normalization, a research workspace schema and automated unit tests. It does not yet provide production authentication, persisted chats, billing, full-text RAG or a completed assistant UI.

## Request lifecycle
1. Client sends `POST /api/research-assistant` with a research question.
2. API validates method, question length, canonical HTTPS origin and required secrets.
3. API calls the shared DARE federated-discovery and registered-DSpace service modules directly in parallel (no protected-preview self-fetch).
4. It normalizes and deduplicates source records; records without HTTP(S) links are discarded.
5. If Groq is configured, bounded metadata/abstract excerpts are sent to Groq with source-marker citation instructions. If not, the API returns the retrieved records in transparent discovery-only mode without fabricating an AI answer.
6. Response includes answer, numbered source records, retrieval health and evidence-level label.

## Vercel environment
Set in Project Settings → Environment Variables:
- `DARE_RESEARCH_ASSISTANT_ENABLED` (required to serve requests; set to `true` only after controlled testing and launch safeguards are approved; otherwise endpoint stays disabled)\n- `GROQ_API_KEY` (required for AI synthesis; secret, server-side only). Without it, the endpoint remains useful in discovery-only mode and clearly says no AI synthesis was generated.
- `GROQ_MODEL` (optional; default `openai/gpt-oss-20b`)
- `DARE_APP_URL` (required; canonical HTTPS origin, e.g. `https://darelibrary.vercel.app`)
- `DARE_DSPACE_REPOSITORIES` (optional JSON array of public DSpace REST connectors; see `api/repository-registry.js`)

For Preview deployments, `DARE_APP_URL` defines the allowed canonical HTTPS browser origin. Discovery services are imported and called directly by the Research Assistant function, avoiding protected-preview self-fetch. Never commit secrets or use a `NEXT_PUBLIC_` prefix for provider keys.

## Endpoint contract
Request: `{"question":"What evidence exists on post-harvest losses in Zimbabwe?"}`

Response includes:
- `answer`: generated synthesis with markers such as [S1]
- `sources`: exact returned records, URLs, author/year metadata and excerpts
- `retrieval`: provider health
- `evidenceLevel`: `none`, `metadata-only` or `metadata-and-abstract-excerpts`
- `model` and `generatedAt`

This endpoint does not accept caller-provided prompts, source URLs or chat history. Source records and licences must be checked at their original locations. Abstract excerpts are not full text.

## Known limitations / production gates
- **Authentication:** not implemented. Do not launch publicly as a private/paid service until DSpace-issued identity tokens are verified server-side and mapped to DARE accounts.
- **Abuse control:** application rate limiting is not yet implemented. The endpoint is disabled by default through `DARE_RESEARCH_ASSISTANT_ENABLED`; do not set it to `true` on a public deployment until authentication, WAF/shared rate limiting and per-user quotas are in place.
- **Usage accounting:** provider token counts and the actual model are returned by the API, and the schema exists, but API calls are not written to the database. Do not charge users or promise quotas yet.
- **Persistence:** schema exists; this endpoint does not save prompts, answers or source snapshots.
- **Retrieval:** metadata and abstracts only. Full-text RAG needs rights-aware acquisition, parsing, chunking, embeddings, vector retrieval and source-span citations.
- **Citation validation:** the server removes source markers that do not map to retrieved source IDs and flags answers with no verifiable citations. The UI turns only verified markers into links to the returned source cards. This does not prove that a cited source supports the sentence; human source checking remains necessary.
- **Privacy:** avoid sending confidential/unpublished research data to a third-party model without notice and an approved data-processing basis.
- **Research integrity:** never claim to have read full text if only metadata was retrieved; do not promise plagiarism detection guarantees.

## Local checks
Node.js 20+: run `npm test`. Unit tests do not call Groq or external discovery services.

## Deployment checklist
1. Confirm Vercel is linked to this repository and intended branch.
2. Add environment variables to Preview first.
3. Configure the DSpace connector only after confirming REST URL and TLS.
4. Run tests and call the endpoint from Preview with a non-sensitive question.
5. Manually inspect retrieved sources, citation markers and evidence labels.
6. Configure provider spend limits.
7. Add authentication, rate limiting, privacy notice and usage accounting before production.
