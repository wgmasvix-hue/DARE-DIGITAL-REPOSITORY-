# DARE Persistent Academic Workspaces — v1

## Identity contract
DSpace 10.x remains the authority for authentication and EPerson identity. DARE does not store DSpace passwords or mint its own substitute identity. The server verifies a bearer token by calling the configured DSpace REST `GET /api/authn/status` endpoint and reading the authenticated EPerson UUID. It provisions a DARE profile keyed by that UUID.

The browser must keep a DSpace bearer token in memory only. Do not put it in localStorage, sessionStorage, URLs, analytics, logs or error messages. A production login experience must also implement DSpace's CSRF cookie/header flow and token refresh/logout behavior. This increment verifies an existing DSpace session; it does not yet implement the login form.

## Database
Apply migrations in order:
1. `001_research_intelligence.sql`
2. `002_african_research_index.sql`
3. `003_persistent_workspaces.sql`

Set server-only Vercel environment variables:
- `DSPACE_API_URL`: HTTPS base URL of the DSpace REST server, e.g. `https://library.dare.co.zw/server`
- `DATABASE_URL`: PostgreSQL connection string for DARE's own database
- `DARE_APP_URL`: canonical HTTPS application origin

Install dependencies with `npm install`. Never expose DATABASE_URL to a `NEXT_PUBLIC_*` variable or client-side code. Keep PostgreSQL network access restricted to trusted application infrastructure.

## Persistent data model
The migration adds user profiles, tasks, notes, saved scholarly resources, reading progress, citations, institutions, institution memberships and audit events. All personal records have an owner foreign key. Institutional membership roles are explicit: institution_admin, librarian, researcher and student.

## Security requirements before production
- Validate DSpace tokens server-side on every authenticated request; do not trust a user UUID supplied by the browser.
- Every query must be scoped by the verified DARE user ID. Institution queries must additionally join active memberships and enforce role permissions.
- Add CSRF protection to browser mutation routes, strict same-origin checks, request-size limits, rate limits and audit events.
- Do not use a shared database role that bypasses application-level ownership checks.
- Configure encrypted backups, restore tests, retention and account-deletion workflows.
- Store no raw DSpace bearer token in DARE tables or logs.
- Use parameterized SQL only.

## Current implementation boundary
`POST /api/workspace-session` verifies an existing DSpace token and creates/returns the linked DARE profile. It is not a complete login flow or a complete CRUD API. The workspace UI still uses browser-local data until the authenticated data endpoints and migration are configured and tested. Do not advertise cross-device sync until those steps are complete.
