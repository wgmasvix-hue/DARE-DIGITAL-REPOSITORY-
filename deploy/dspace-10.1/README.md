# DARE server deployment — DSpace 10.1

This directory prepares a DSpace 10.1 backend + Angular UI deployment for a new Linux server. It is a **bootstrap/staging configuration**, not a certified production image.

## Important upstream warning

The DSpace project explicitly says its published Docker images and quick-start Compose resources are intended for development/testing and are **not production-ready**. Before storing important institutional records, harden and build maintained images from the official 10.1 source, scan them, review configuration, test recovery, and arrange monitoring. References:
- DSpace 10.1 release: https://github.com/DSpace/DSpace/releases/tag/dspace-10.1
- Angular 10.1 release: https://github.com/DSpace/dspace-angular/releases/tag/dspace-10.1
- Official Docker Compose guidance: https://github.com/DSpace/DSpace/tree/dspace-10.1

## Layout and services

- DSpace REST backend: `dspace/dspace:dspace-10.1`
- DSpace Angular UI: `dspace/dspace-angular:dspace-10.1-dist`
- PostgreSQL 15
- DSpace Solr image matching DSpace 10.1
- Persistent Docker volumes for PostgreSQL, Solr and the DSpace assetstore
- Host Caddy terminates HTTPS and proxies to loopback-only ports

Only ports 80/443 should be publicly reachable (plus SSH restricted to trusted administration IPs). PostgreSQL 5432 and Solr 8983 are not published. REST 8080 and UI 4000 are bound to 127.0.0.1.

## Server prerequisites

Recommended starting point for a single-node pilot: x86_64 Linux, 8+ vCPU, 24 GB RAM, fast SSD/NVMe with capacity sized for files and backups, Docker Engine with Compose plugin, and a stable public IP. More RAM/storage may be required as the assetstore grows. Keep database and assetstore on durable storage; ideally put the assetstore and backups on separate volumes.

Install Docker Engine using the official instructions for your Linux distribution. Do not expose the Docker socket or database ports publicly.

## First deployment

1. Clone the repository and check out this deployment branch:
   ```bash
   git clone https://github.com/wgmasvix-hue/DARE-DIGITAL-REPOSITORY-.git
   cd DARE-DIGITAL-REPOSITORY-
   git checkout dare/server-deployment-dspace-10.1-20261204
   cd deploy/dspace-10.1
   ```
2. Create the environment file:
   ```bash
   cp .env.example .env
   chmod 600 .env
   openssl rand -hex 32
   ```
   Put the generated value in `DSPACE_DB_PASSWORD`. Set the real hostname in `DSPACE_PUBLIC_HOST`, `DSPACE_UI_URL` and `DSPACE_REST_URL`. Do not use the example hostname.
3. Start the stack:
   ```bash
   bash install.sh
   docker compose ps
   docker compose logs -f --tail=100
   ```
4. Configure host Caddy using `Caddyfile.example`, replacing the example domain. Ensure DNS A/AAAA records point to this server and allow inbound 80/443.
5. Validate:
   - `curl -fsS http://127.0.0.1:8080/server/api`
   - `curl -I http://127.0.0.1:4000/`
   - Visit `https://YOUR_HOSTNAME` and confirm browser login, search, item view and file access.
6. Create the initial administrator using the matching DSpace 10.1 CLI image:
   ```bash
   docker compose --profile tools run --rm dspace-cli create-administrator \\
     -e admin@YOUR_DOMAIN -f DARE -l Administrator -p 'USE_A_NEW_STRONG_PASSWORD' -c en
   ```
   Use a unique password and store it in a password manager. Do not leave demo/default credentials in place. Follow the official 10.1 installation guide.

## Backup and recovery

Run:
```bash
bash backup.sh
```
The script exports a PostgreSQL custom-format dump and the complete assetstore. Copy backups off-server, encrypt them, retain multiple generations, and test restoration on a separate host. Solr indexes are rebuildable; PostgreSQL metadata and assetstore files are not interchangeable and both must be preserved.

Never run `docker compose down -v` on a live repository: it deletes persistent volumes. A backup is not proven until a restore test succeeds.

## DARE application integration

The DARE discovery frontend currently includes Vercel-style serverless API routes. This DSpace deployment does not automatically convert those routes into a standalone Node service. Keep DARE and DSpace independently deployable: DARE calls the DSpace REST API through the public `/server` path or a configured server-side bridge. Before moving the DARE frontend itself onto this host, audit and port its API routes/runtime and test them; do not assume cloning alone makes the existing Vercel functions runnable.

## Production hardening gate

Before production use:
- Build and pin your own backend, Angular and Solr images from the official 10.1 release sources; record immutable digests.
- Review DSpace configuration, CORS, trusted proxy ranges, mail, registration, authentication, HTTPS and administrator policy.
- Add host firewall rules, SSH key-only access, unattended security updates, intrusion monitoring and resource alerts.
- Use encrypted off-host backups with documented recovery objectives.
- Test database restore, assetstore restore, Solr reindex, upgrade and rollback procedures.
- Add monitoring for disk, RAM, containers, HTTP health and backup freshness.
- Configure a separate staging environment and perform a security review.

This branch does not deploy anything to a server or change production DNS.
