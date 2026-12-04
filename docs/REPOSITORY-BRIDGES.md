# DARE Repository Integration Engine

DARE is a federated discovery layer. Participating institutions retain their DSpace installations, records, access controls and files.

## Initial bridge scope

- DSpace 7.x–10.x REST discovery API (live search).
- Repository registry configured through `DARE_DSPACE_REPOSITORIES`.
- Per-repository health/status in search responses.
- Normalised metadata with source institution and canonical item links.
- OAI-PMH is a separate metadata-harvesting connector (planned next); OAI-PMH ListRecords is not a keyword-search API.
- DSpace 6.x requires a separate legacy REST adapter and is not claimed as supported by this first bridge.

## Vercel environment variable

Add `DARE_DSPACE_REPOSITORIES` as a JSON array. Example (replace placeholders with endpoints that the institution has authorised DARE to query):

```json
[
  {
    "id": "institution-example",
    "name": "Example University Repository",
    "institution": "Example University",
    "country": "Zimbabwe",
    "version": "DSpace 10.1",
    "apiBaseUrl": "https://repository.example.ac.zw/server",
    "uiBaseUrl": "https://repository.example.ac.zw"
  }
]
```

The API base URL must be the DSpace REST server root, normally ending in `/server`. Use public HTTPS endpoints. Do not put passwords, API tokens or other secrets in this variable. The bridge deliberately does not accept arbitrary URLs from browser requests, preventing an open-proxy/SSRF vulnerability.

## Preview integration test

The Research Assistant Preview branch is configured with the public AfricArXiv DSpace REST endpoint as a test connector. This validates the registered-DSpace bridge without claiming it is DARE's own repository. The production environment remains separate and must be configured with DARE's own DSpace 10.1 hostname once the VPS is deployed.

## Endpoints

- `GET /api/repository-registry` — safe public list of configured repositories (no internal API base URLs).
- `GET /api/dspace-search?q=food%20security` — searches all configured DSpace 7+ repositories.
- `GET /api/dspace-search?q=food%20security&repository=institution-example` — searches one registered repository.

## Metadata and rights

DARE indexes metadata and links back to each repository. It does not copy files or bypass embargoes, authentication, licences or institutional access controls. A record's rights field is a hint from source metadata, not a legal determination; users must check the authoritative record.

## Next implementation phases

1. Test and register real institutional endpoints with permission.
2. Add OAI-PMH Identify/ListMetadataFormats/ListRecords harvesting with provenance, incremental resumption tokens and deduplication.
3. Add DSpace 6 legacy REST adapter after obtaining a test endpoint.
4. Add scheduled repository health checks and harvest reports.
5. Connect the DARE frontend search UI to `/api/dspace-search` and render clearly attributed results.
