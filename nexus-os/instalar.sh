#!/bin/sh
set -eu
cd "$(dirname "$0")"
docker info >/dev/null 2>&1 || { echo "Docker no está en marcha. Instálalo o ábrelo y repite este paso."; exit 1; }
nodo() { docker run --rm -i --user "$(id -u):$(id -g)" -v "$PWD:/w" -w /w node:22-bookworm-slim node "$@"; }
[ -f .env ] || nodo scripts/setup.mjs </dev/null
echo "Preparando NEXUS. La primera vez tarda varios minutos…"
docker compose up -d --build --wait || { echo "Si el puerto 3000 está ocupado, cambia NEXUS_PORT y APP_URL en .env"; exit 1; }
echo "NEXUS está listo en http://localhost:3000"
echo "Guarda una copia de .env en un lugar seguro."
