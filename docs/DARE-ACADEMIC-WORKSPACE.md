# DARE Personal Academic Workspace — v1

## What this increment delivers
A responsive workspace entry point at `/workspace.html` with six connected areas:
- Overview: personal progress, tasks and project continuation.
- Research Assistant: calls the existing server-side `POST /api/research-assistant` endpoint and displays the returned evidence level and sources.
- My Library: searches the existing federated repository endpoint and saves selected source records.
- Research Projects: creates and tracks project milestones/progress.
- Notes & Ideas: captures research notes and links them to projects.
- Citation Desk: formats a basic APA-style reference, with a verification reminder.

## Persistence and limitations
The first increment stores tasks, notes, projects and saved resources in browser localStorage. It is device/browser-local and is not account sync, a backup, or a production multi-user data store. The UI states this explicitly. Do not rely on it as the only copy of important research. Cross-device persistence requires DSpace identity integration plus a DARE-owned database and authenticated API.

## Security and research integrity
- Groq keys remain server-side; the workspace never receives provider secrets.
- Research Assistant uses the existing endpoint and its server-side origin/feature controls.
- Source links open the original record; the interface does not claim full-text access.
- Citation formatting is a convenience, not bibliographic verification.
- Do not send confidential or unpublished work to an external AI provider without an approved data-handling basis.

## Next backend phase
1. Verify DSpace-issued identity tokens server-side.
2. Add DARE user, profile and preferences APIs.
3. Persist projects, notes, tasks, saved resources and citation records in PostgreSQL.
4. Add per-user authorisation, quotas, audit events, backups and retention controls.
5. Add institutional librarian workspace, collection management and analytics.
6. Add rights-aware full-text ingestion and source-span citation support.
