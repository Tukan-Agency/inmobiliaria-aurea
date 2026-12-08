#!/usr/bin/env bash
# Lo ejecuta GitHub Actions en el servidor. NO ejecutar a mano salvo emergencia documentada.
# Uso: deploy.sh <image_tag>
# Requiere en el entorno: REGISTRY_IMAGE, GHCR_USER, GHCR_TOKEN (token efímero del job).
set -euo pipefail

APP_DIR=/www/wwwroot/markenses/backend
NEW_TAG="${1:?falta image tag}"
cd "$APP_DIR"

[ -f backend.env ] || { echo "ERROR: falta $APP_DIR/backend.env (ejecutar server-setup.sh)"; exit 1; }

# Valores persistentes del servidor (puerto / interfaz). Se conservan entre despliegues.
PREV_TAG="$(grep -E '^IMAGE_TAG=' .env 2>/dev/null | cut -d= -f2 || true)"
BACKEND_PORT="$(grep -E '^BACKEND_PORT=' .env 2>/dev/null | cut -d= -f2 || echo 1337)"
BACKEND_BIND="$(grep -E '^BACKEND_BIND=' .env 2>/dev/null | cut -d= -f2 || echo 127.0.0.1)"
BACKEND_PORT="${BACKEND_PORT:-1337}"
BACKEND_BIND="${BACKEND_BIND:-127.0.0.1}"

write_env() {
  umask 077
  printf 'REGISTRY_IMAGE=%s\nIMAGE_TAG=%s\nBACKEND_PORT=%s\nBACKEND_BIND=%s\n' \
    "$REGISTRY_IMAGE" "$1" "$BACKEND_PORT" "$BACKEND_BIND" > .env
}

# Login efímero al registro: el token caduca al terminar el job de Actions
echo "$GHCR_TOKEN" | docker login ghcr.io -u "$GHCR_USER" --password-stdin >/dev/null
trap 'docker logout ghcr.io >/dev/null 2>&1 || true' EXIT

# Respaldo previo a cada despliegue
"$APP_DIR/backup.sh" pre-deploy || echo "WARN: backup previo falló"

write_env "$NEW_TAG"
docker compose pull
docker compose up -d --remove-orphans

wait_healthy() {
  for _ in $(seq 1 60); do
    s=$(docker inspect -f '{{.State.Health.Status}}' markenses-backend 2>/dev/null || echo none)
    [ "$s" = healthy ] && return 0
    sleep 5
  done
  return 1
}

if wait_healthy; then
  echo "OK: backend desplegado $NEW_TAG en $BACKEND_BIND:$BACKEND_PORT"
  docker image prune -af --filter "until=168h" >/dev/null || true
  exit 0
fi

echo "ERROR: el backend no quedó sano. Logs:"
docker compose logs --tail=150 || true

if [ -n "$PREV_TAG" ] && [ "$PREV_TAG" != "$NEW_TAG" ]; then
  echo "Rollback automático a $PREV_TAG"
  write_env "$PREV_TAG"
  docker compose up -d --remove-orphans
fi
exit 1
