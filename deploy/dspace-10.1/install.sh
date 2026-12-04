#!/usr/bin/env bash
set -Eeuo pipefail
cd "$(dirname "$0")"

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker Engine is missing. Install Docker Engine and the Compose plugin first." >&2
  exit 1
fi
docker compose version >/dev/null

if [[ ! -f .env ]]; then
  cp .env.example .env
  secret="$(openssl rand -hex 32)"
  sed -i "s/REPLACE_WITH_LONG_RANDOM_SECRET/$secret/" .env
  chmod 600 .env
  echo "Created .env with a generated database password."
  echo "Edit DSPACE_PUBLIC_HOST, DSPACE_UI_URL and DSPACE_REST_URL before continuing."
  exit 0
fi

if grep -q 'repository.example.org' .env; then
  echo "Set the real public hostname in .env before starting." >&2
  exit 1
fi
if grep -q 'REPLACE_WITH_LONG_RANDOM_SECRET' .env; then
  echo "Replace the database password in .env before starting." >&2
  exit 1
fi

docker compose config --quiet
docker compose pull
docker compose up -d
echo "Containers requested. Follow startup with: docker compose logs -f --tail=100"
