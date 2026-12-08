#!/usr/bin/env bash
# PREPARACIÓN ÚNICA DEL SERVIDOR (una sola vez, como root).
# - Instala Docker si falta
# - Crea /www/wwwroot/markenses/{backend,frontend} con permisos restringidos
# - Genera backend.env con secretos aleatorios NUEVOS (nunca salen del servidor)
# - Programa el backup diario
# Uso: bash server-setup.sh
# Las URLs públicas (PUBLIC_URL, CORS_ORIGINS) se versionan en docker-compose.yml.
set -euo pipefail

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

# Backup diario a las 03:30
CRON_LINE="30 3 * * * $APP_DIR/backup.sh daily >> /root/backups/markenses-backup.log 2>&1"
( crontab -l 2>/dev/null | grep -v "$APP_DIR/backup.sh" ; echo "$CRON_LINE" ) | crontab -

echo "Servidor preparado en $ROOT"
