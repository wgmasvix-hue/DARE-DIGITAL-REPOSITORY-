# DARE deployment preparation

The server deployment work is in `deploy/dspace-10.1/`.

## What is ready in this branch
- DSpace 10.1 backend + Angular 10.1 production-distribution image configuration.
- PostgreSQL 15 and matching Solr service with persistent Docker volumes.
- Loopback-only REST/UI ports for a host Caddy reverse proxy.
- Environment template, initialisation script, backup script and deployment notes.
- Optional DSpace CLI profile for administrator creation and maintenance.

## Clone on the new server

```bash
git clone https://github.com/wgmasvix-hue/DARE-DIGITAL-REPOSITORY-.git
cd DARE-DIGITAL-REPOSITORY-
git checkout dare/server-deployment-dspace-10.1-20261204
cd deploy/dspace-10.1
cp .env.example .env
chmod 600 .env
```

Edit `.env` with the real repository hostname and a unique long database password, then:
```bash
./install.sh
docker compose ps
docker compose logs -f --tail=100
```

See [the DSpace deployment guide](dspace-10.1/README.md) for DNS, Caddy, administrator creation, security hardening and backup instructions.

## Scope and important limitation

This branch does not change the production domain, Vercel deployment, or any live server. The DARE discovery site currently has Vercel-style serverless API routes. This branch prepares DSpace 10.1; it does not yet migrate those DARE API routes to a standalone server runtime. Keep the current DARE preview/production deployment separate until that migration and its tests are complete.

The DSpace Docker images published by the upstream project are explicitly described as development/testing quick-start resources, not production-ready images. This Compose stack is therefore for bootstrap/staging pending image hardening and security review.
