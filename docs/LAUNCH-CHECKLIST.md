# DARE launch checklist

This checklist separates what has been verified in Preview from what still requires owner infrastructure or approval.

## Verified in Preview
- [x] DARE homepage and Research Assistant composer deploy on Vercel.
- [x] Federated scholarly discovery responds from OpenAlex, AfricArXiv, Zenodo, DataCite and Crossref.
- [x] Registered DSpace REST connector works against the public AfricArXiv repository.
- [x] Source records are normalized, deduplicated and balanced across providers.
- [x] Discovery-only mode returns source records and abstract excerpts without inventing an AI answer when Groq is absent.
- [x] Groq request flow, citation-marker validation and usage extraction pass mocked integration tests.
- [x] Verified source markers link to source cards; copy, BibTeX and RIS controls are present.
- [x] Production feature flag is not enabled by this Preview configuration.
- [x] Research Assistant unit tests and DSpace Compose validation pass in GitHub Actions.

## Owner actions needed for a live AI synthesis
1. Add `GROQ_API_KEY` as a Vercel Preview secret for branch `dare/research-assistant-v1-20261204`. Never commit the key or paste it into chat.
2. Test a non-sensitive research question in the protected Preview deployment.
3. Check the answer, source markers, original URLs, model name and token usage.
4. Set spend/rate limits in the Groq account.

## DARE's own DSpace 10.1 VPS
1. Review and merge the DSpace deployment PR only after approving the deployment approach.
2. Provision the separate VPS and deploy the Compose bundle.
3. Configure Caddy and a public HTTPS repository hostname.
4. Verify `https://YOUR-REPOSITORY-HOST/server/api` and a real item search.
5. Add the DARE DSpace REST root to `DARE_DSPACE_REPOSITORIES` in Preview.
6. Keep database, Solr and internal service ports private. Test backup and restore.

AfricArXiv is only the current Preview integration-test connector; it is not DARE's own repository.

## Persistence, identity and production gates
- [ ] Provision the DARE PostgreSQL database and apply `database/migrations/001_research_intelligence.sql`.
- [ ] Implement and test DSpace-issued identity verification and map verified users to DARE research accounts.
- [ ] Add authenticated project/conversation persistence and ownership checks.
- [ ] Add shared rate limiting and per-user quotas before enabling public AI access.
- [ ] Persist provider token usage and enforce entitlement checks before billing.
- [ ] Publish privacy/data-processing notice for questions sent to Groq.
- [ ] Validate citation claims against the original source; marker validation alone does not prove semantic support.
- [ ] Implement rights-aware full-text acquisition, parsing, chunking and RAG before claiming full-text research.

## Domain and production release
- [ ] Confirm whether `library.dare.co.zw` is the approved public hostname and whether it currently serves another site.
- [ ] Add/verify the domain in Vercel, then update the WebZim DNS record exactly as Vercel instructs.
- [ ] Deploy a reviewed production commit and verify HTTPS, redirects, search and DSpace connectivity.
- [ ] Keep `DARE_RESEARCH_ASSISTANT_ENABLED` off in production until authentication, rate limiting, privacy and usage accounting gates above pass.

## Current Preview configuration
- Vercel project: `darelibrary`
- Branch: `dare/research-assistant-v1-20261204`
- Preview-only feature flag: `DARE_RESEARCH_ASSISTANT_ENABLED=true`
- Preview-only DSpace test connector: AfricArXiv
- Default Groq model: `openai/gpt-oss-20b`
- Groq secret: not yet configured
- DARE-owned DSpace VPS: not yet registered
- PostgreSQL runtime: not yet provisioned
- Production feature flag: remains disabled
