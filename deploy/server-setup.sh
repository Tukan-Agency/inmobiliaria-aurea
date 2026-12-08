#!/usr/bin/env bash
# PREPARACIÓN ÚNICA DEL SERVIDOR (una sola vez, como root).
# - Instala Docker si falta
# - Crea /www/wwwroot/markenses/{backend,frontend} con permisos restringidos
# - Genera backend.env con secretos aleatorios NUEVOS (nunca salen del servidor)
# - Programa el backup diario
# Uso:
#   PUBLIC_API_URL=https://api.dominio.com \
#   FRONTEND_ORIGINS=https://dominio.com,https://www.dominio.com \
#   BACKEND_PORT=1337 BACKEND_BIND=127.0.0.1 bash server-setup.sh
set -euo pipefail

: "${PUBLIC_API_URL:?Define PUBLIC_API_URL}"
: "${FRONTEND_ORIGINS:?Define FRONTEND_ORIGINS}"
BACKEND_PORT="${BACKEND_PORT:-1337}"
BACKEND_BIND="${BACKEND_BIND:-127.0.0.1}"
IS_PROXIED="${IS_PROXIED:-true}"

ROOT=/www/wwwroot/markenses
APP_DIR=$ROOT/backend

if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sh
fi
systemctl enable --now docker

mkdir -p "$APP_DIR"/{data,uploads} "$ROOT/frontend"
chmod 750 "$APP_DIR"
# El contenedor de Strapi corre como usuario "node" (uid 1000)
chown -R 1000:1000 "$APP_DIR/data" "$APP_DIR/uploads"
chmod 750 "$APP_DIR/data"

if [ ! -f "$APP_DIR/backend.env" ]; then
  rnd() { openssl rand -base64 32 | tr -d '\n'; }
  umask 077
  cat > "$APP_DIR/backend.env" <<EOF
HOST=0.0.0.0
PORT=1337
PUBLIC_URL=$PUBLIC_API_URL
IS_PROXIED=$IS_PROXIED
CORS_ORIGINS=$FRONTEND_ORIGINS
APP_KEYS=$(rnd),$(rnd),$(rnd),$(rnd)
API_TOKEN_SALT=$(rnd)
ADMIN_JWT_SECRET=$(rnd)
TRANSFER_TOKEN_SALT=$(rnd)
JWT_SECRET=$(rnd)
ENCRYPTION_KEY=$(rnd)
FLAG_NPS=false
FLAG_PROMOTE_EE=false
EOF
  chmod 600 "$APP_DIR/backend.env"
  echo "backend.env generado con secretos nuevos."
else
  echo "backend.env ya existe: no se toca."
fi

# Puerto/interfaz persistentes (deploy.sh los conserva)
if [ ! -f "$APP_DIR/.env" ]; then
  umask 077
  printf 'BACKEND_PORT=%s\nBACKEND_BIND=%s\n' "$BACKEND_PORT" "$BACKEND_BIND" > "$APP_DIR/.env"
fi

# Backup diario a las 03:30
CRON_LINE="30 3 * * * $APP_DIR/backup.sh daily >> /root/backups/markenses-backup.log 2>&1"
( crontab -l 2>/dev/null | grep -v "$APP_DIR/backup.sh" ; echo "$CRON_LINE" ) | crontab -

echo "Servidor preparado en $ROOT"
