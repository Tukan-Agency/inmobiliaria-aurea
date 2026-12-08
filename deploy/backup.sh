#!/usr/bin/env bash
# Respaldo de la base SQLite y de las imágenes de Strapi. Conserva 14 días.
# Uso: backup.sh [etiqueta]   (cron diario + automático antes de cada deploy)
set -euo pipefail

APP_DIR=/www/wwwroot/markenses/backend
DEST=/root/backups/markenses   # fuera de /www/wwwroot: nunca servible por web
LABEL="${1:-daily}"
STAMP="$(date +%Y%m%d-%H%M%S)"
mkdir -p "$DEST"
chmod 700 "$DEST"

if [ -f "$APP_DIR/data/data.db" ]; then
  # Copia consistente aunque Strapi esté escribiendo (API de backup de SQLite)
  docker run --rm -v "$APP_DIR/data:/data:ro" -v "$DEST:/out" alpine:3.20 \
    sh -c "apk add --no-cache sqlite >/dev/null && sqlite3 /data/data.db \".backup '/out/db-$STAMP-$LABEL.db'\""
  gzip -f "$DEST/db-$STAMP-$LABEL.db"
fi

if [ -d "$APP_DIR/uploads" ]; then
  tar -czf "$DEST/uploads-$STAMP-$LABEL.tar.gz" -C "$APP_DIR" uploads
fi

find "$DEST" -type f -mtime +14 -delete
echo "Backup listo en $DEST ($STAMP-$LABEL)"
