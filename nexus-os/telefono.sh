#!/bin/sh
set -eu
cd "$(dirname "$0")"
docker info >/dev/null 2>&1 || { echo "Docker no está en marcha. Instálalo o ábrelo y repite este paso."; exit 1; }
nodo() { docker run --rm -i --user "$(id -u):$(id -g)" -v "$PWD:/w" -w /w node:22-bookworm-slim node "$@"; }
[ -f .env ] || { echo "Primero ejecuta: sh instalar.sh"; exit 1; }
ts() { docker compose --profile telefono exec "$@"; }
docker compose --profile telefono up -d --wait telefono
echo "1. Entra con tu cuenta en el enlace que aparece. Si ya entraste, este paso se salta solo."
ts telefono tailscale up --hostname=nexus --accept-dns=false
echo "2. Activando la dirección segura. Si aparece un enlace, ábrelo y acepta."
ts telefono tailscale serve --bg http://app:3000
ts -T telefono tailscale status --json | nodo scripts/direccion.mjs
docker compose up -d --wait
echo "3. En el teléfono instala Tailscale, entra con la misma cuenta y abre esa dirección."
