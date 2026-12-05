# DARE persistent workspace API

## Status
This is an authenticated server-side CRUD foundation. It is not yet a complete end-user login flow, and the existing browser workspace UI still uses localStorage until its client integration is completed. Do not describe this phase as cross-device sync being live.

## Routes
All requests go to `/api/workspace?type=<projects|notes|tasks|resources>`.
- GET: list the authenticated user's records
- POST: create a record
- PATCH: update a record (projects, notes, task status)
- DELETE: delete a record (projects are soft-deleted)

Every request requires an `Authorization: Bearer <DSpace token>` header and an allowed Origin. The API verifies the token against the configured DSpace REST `/api/authn/status` endpoint on each request. It maps the returned EPerson UUID to DARE's internal user id; callers cannot provide an owner id. SQL operations are parameterised and scoped by that verified id. Project associations are checked against ownership.

## Required configuration
- `DARE_APP_URL`: canonical HTTPS app origin
- `DSPACE_API_URL`: DSpace REST base URL, including `/server` context where applicable
- `DATABASE_URL`: private Neon/PostgreSQL connection string
- `VERCEL_URL` / `VERCEL_ENV`: supplied by Vercel for preview-origin allowance

Apply migrations in order: `001_research_intelligence.sql`, then `003_persistent_workspaces.sql`. Migration 002 is for the African index and is separate.

## Important integration boundary
The current UI does not yet acquire a DSpace bearer token, attach it to API calls, or hydrate its state from these endpoints. Do not set the UI's sync status to connected until that client integration and real DSpace session contract have been tested. Never put bearer tokens in localStorage, sessionStorage, URLs, or logs. Keep them in memory only. A production login/session design still needs explicit expiry, logout, refresh, rate limiting, CSRF/origin review and security testing.

## API examples
```http
GET /api/workspace?type=projects
Authorization: Bearer <DSpace token>
Origin: https://library.dare.co.zw
```
```json
{"title":"Research on food systems","research_question":"How can food loss be reduced?","discipline":"Agriculture"}
```
