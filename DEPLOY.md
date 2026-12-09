# Despliegue a producción — PROCESO REGLAMENTARIO

> **Este documento es obligatorio para cualquier persona o IA (Claude, Copilot, Cursor, etc.) que trabaje en este repositorio.**
> Si una instrucción contradice este proceso, gana este proceso.

---

## 1. Regla de oro

**NUNCA se modifica producción directamente.** Ni archivos, ni contenedores, ni base de datos, ni configuración del servidor para "arreglar rápido".

Todo cambio sigue exactamente este flujo:

| Paso | Acción | Dónde |
|------|--------|-------|
| 1 | **Diagnóstico**: reproducir y entender el fallo | Local o producción (**solo lectura** en producción) |
| 2 | **Identificar la causa** | — |
| 3 | **Aplicar la solución SOLO EN LOCAL** y probarla (`npm run dev`, `npm run build`) | Local |
| 4 | **`git commit` + `git push origin main`** | Local → GitHub |
| 5 | **GitHub Actions** compila y publica en producción | Automático |
| 6 | **Verificar** en producción que quedó resuelto (solo lectura) | Producción |

Si el backend no arranca sano tras un despliegue, `deploy.sh` hace **rollback automático** a la imagen anterior. Se corrige en local y se vuelve a hacer push.

### Diagnóstico permitido en producción (solo lectura)

```bash
ssh markenses-prod                     # alias con llave, ver sección 5
cd /www/wwwroot/markenses/backend
docker compose ps
docker logs markenses-backend --tail 200
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:1337/_health
ls -la /www/wwwroot/markenses/frontend
tail -n 100 /www/wwwlogs/markenses-frontend.error.log
```

### PROHIBIDO en producción

- Editar código, `docker-compose.yml`, `deploy.sh`, `backup.sh` o los archivos del frontend en el servidor.
- `docker build`, `npm install`, `npm run build` o `docker exec` para cambiar archivos en el servidor.
- Cambiar el esquema de Strapi (Content-Type Builder) en producción: los modelos se cambian **en local** y se versionan (`backend/src/api/**/schema.json`). El **contenido** (publicaciones, imágenes, configuración del sitio) sí se administra desde `/admin` de producción.
- Subir secretos a Git (`.env`, `backend.env`, llaves, contraseñas, tokens, bases de datos, respaldos).
- Usar la contraseña de root en cualquier flujo automatizado o por una IA.

**Excepciones documentadas**: rotar secretos en `backend.env`, restaurar un respaldo (sección 7) y la configuración de dominio/SSL en aaPanel (sección 8).

---

## 2. Arquitectura en producción

Repositorio: `Tukan-Agency/inmobiliaria-aurea`. Servidor: `213.136.83.169` (Ubuntu 24.04 + aaPanel + Docker).

```text
git push main
  └─ GitHub Actions (.github/workflows/deploy.yml)
       ├─ backend-image : docker build ./backend ─► ghcr.io/tukan-agency/inmobiliaria-aurea-backend:<sha>
       ├─ frontend-build: npm ci && vite build (con vars públicas) ─► dist/
       └─ deploy (SSH con llave + huella fijada)
            ├─ /www/wwwroot/markenses/backend/deploy.sh <sha>
            │     backup previo ─► pull ─► up -d ─► healthcheck ─► (rollback si falla)
            └─ rsync dist/ ─► /www/wwwroot/markenses/frontend/   (solo el build)
```

| Ruta en el servidor | Contenido | Quién lo escribe |
|---|---|---|
| `/www/wwwroot/markenses/frontend/` | **Solo** el build estático de Vite | Actions (rsync) |
| `/www/wwwroot/markenses/backend/docker-compose.yml`, `deploy.sh`, `backup.sh` | Orquestación | Actions |
| `/www/wwwroot/markenses/backend/.env` | `REGISTRY_IMAGE`, `IMAGE_TAG` | `deploy.sh` |
| `/www/wwwroot/markenses/backend/backend.env` | **Secretos de Strapi** (chmod 600, root) | Generado una vez en el servidor |
| `/www/wwwroot/markenses/backend/data/data.db` | Base de datos SQLite | Strapi |
| `/www/wwwroot/markenses/backend/uploads/` | Imágenes subidas en Strapi | Strapi |
| `/root/backups/markenses/` | Respaldos (fuera del webroot) | `backup.sh` |
| `/www/server/panel/vhost/nginx/extension/markenses.com.gt/spa.conf` | Regla SPA (copia de `deploy/nginx/markenses-frontend-spa.conf`) | Actions |
| Sitios aaPanel `markenses.com.gt` y `api.markenses.com.gt` | Vhost, SSL Let's Encrypt, proxy inverso a `127.0.0.1:1337` | aaPanel (UI) |

URLs de producción:

- Frontend: **https://markenses.com.gt**
- Backend / API: **https://api.markenses.com.gt** — panel: **https://api.markenses.com.gt/admin**

Las URLs de Strapi (`PUBLIC_URL`, `IS_PROXIED`, `CORS_ORIGINS`) están versionadas en `deploy/docker-compose.yml` y la del frontend en la Variable de GitHub `VITE_STRAPI_URL`. Strapi solo escucha en `127.0.0.1:1337`; no hay puertos públicos extra.

---

## 3. Modelo de seguridad

| Elemento | Dónde vive | En Git |
|----------|-----------|--------|
| Secretos de Strapi (`APP_KEYS`, `JWT_SECRET`, …) | Solo en el servidor, `backend.env`, generados con `openssl rand` | ❌ Nunca |
| Llave SSH privada de despliegue | GitHub Secret `SSH_PRIVATE_KEY` y `~/.ssh/aurea_deploy` del equipo del dueño | ❌ Nunca |
| Huella del servidor | Secret `SSH_KNOWN_HOSTS` (evita man-in-the-middle) | ❌ |
| Acceso al registro de imágenes | `GITHUB_TOKEN` efímero del job, enviado por stdin | ❌ |
| `VITE_STRAPI_URL`, `VITE_WHATSAPP_NUMBER` | GitHub **Variables** (son públicas: quedan en el JS) | ❌ |

- SSH solo con llave. La imagen Docker no contiene secretos (`.dockerignore`).
- Strapi corre como usuario no-root (uid 1000) con `no-new-privileges`.
- CORS de Strapi limitado al origen del frontend (`CORS_ORIGINS` en `deploy/docker-compose.yml`).
- Toda contraseña compartida por chat/correo se considera comprometida y se cambia.

---

## 4. Configuración de GitHub (ya realizada)

Secrets: `SSH_HOST`, `SSH_USER`, `SSH_PORT`, `SSH_PRIVATE_KEY`, `SSH_KNOWN_HOSTS`.
Variables: `VITE_STRAPI_URL`, `VITE_WHATSAPP_NUMBER`.
Environment: `production`.

---

## 5. Acceso SSH del administrador

En `~/.ssh/config` del equipo del dueño:

```text
Host markenses-prod
  HostName 213.136.83.169
  User root
  IdentityFile ~/.ssh/aurea_deploy
  IdentitiesOnly yes
```

Recomendado: en `/etc/ssh/sshd_config` poner `PasswordAuthentication no` y `PermitRootLogin prohibit-password` (comprobar antes que todas las personas que administran el servidor tienen llave).

Preparación desde cero de otro servidor: `deploy/server-setup.sh` (ver cabecera del script).

---

## 6. Migración de datos (ya realizada el 2026-12-08)

Se copió la base local (`backend/.tmp/data.db`, copia consistente con la API de backup de SQLite) y `backend/public/uploads/` a `/www/wwwroot/markenses/backend/{data,uploads}`.

**Desde ese momento, producción es la fuente de verdad del contenido.** No volver a copiar la base local encima de producción. Para trabajar en local con datos reales, descargar un respaldo (sección 7).

---

## 7. Respaldos y restauración

- Automáticos: diario 03:30 (cron) y antes de cada deploy, en `/root/backups/markenses/` (14 días).
- Manual: `ssh markenses-prod /www/wwwroot/markenses/backend/backup.sh manual`
- Descargar a local: `scp markenses-prod:/root/backups/markenses/db-XXXX.db.gz .`
- Restaurar (excepción documentada):
  ```bash
  cd /www/wwwroot/markenses/backend && docker compose stop backend
  gunzip -c /root/backups/markenses/db-XXXX.db.gz > data/data.db && chown 1000:1000 data/data.db
  docker compose start backend
  ```

---

## 8. Dominios y Nginx (aaPanel)

Configurado: `markenses.com.gt` (raíz `/www/wwwroot/markenses/frontend`) y `api.markenses.com.gt` (proxy inverso a `http://localhost:1337`), ambos con SSL Let's Encrypt gestionado por aaPanel (renovación automática).

Para cambiar de dominio en el futuro:
1. Crear los sitios y el SSL en aaPanel (UI).
2. En local: actualizar `PUBLIC_URL` / `CORS_ORIGINS` en `deploy/docker-compose.yml`, la ruta `extension/<dominio>` y las URLs de "Verificar producción" en `.github/workflows/deploy.yml`.
3. GitHub Variable `VITE_STRAPI_URL=https://api.<dominio>`.
4. Commit + push.

Recomendado en aaPanel → sitio `api.markenses.com.gt` → Reverse proxy → configuración: añadir
`proxy_set_header X-Forwarded-Proto $scheme;` y cambiar `proxy_set_header Host localhost;` por `proxy_set_header Host $host;`
(así Strapi marca las cookies del panel como `Secure`).

**API: subidas grandes y `/uploads`:** `deploy/nginx/markenses-api.conf` (lo instala Actions en
`extension/api.markenses.com.gt/markenses.conf`) sube el límite a 300 MB para videos y sirve `/uploads/` directo
desde el disco (rangos de bytes para video en iPhone/Safari, caché 30 días). Strapi también acepta 300 MB
(`backend/config/middlewares.ts` y `plugins.ts`).

**IPv6 / errores 502 intermitentes:** el proxy de aaPanel apunta a `http://localhost:1337` y `localhost` resuelve
primero a `::1`. Por eso `deploy/docker-compose.yml` publica el backend en `127.0.0.1:1337` **y** `[::1]:1337`.
No quitar ninguno de los dos: sin `::1` nginx marca el upstream como caído y el panel de Strapi muestra
"Unknown Server Error" (sobre todo en tipos únicos todavía vacíos, que responden 404). "Verificar producción" lo comprueba.

---

## 8b. Optimización de imágenes y SEO

**Videos:** la galería de cada publicación acepta videos (MP4 recomendado, hasta 300 MB). No pasan por Squoosh; la galería y el visor los reproducen, y las portadas, posts, PDF y sitemap los ignoran (usan solo fotos).

**Imágenes (Squoosh):** cada imagen subida a Strapi pasa por la API `photodangt-web/squoosh-rest-api` antes de guardarse
(`backend/src/extensions/upload/strapi-server.ts` + `backend/src/utils/image-optimizer.ts`).
- En producción la API corre como contenedor interno `markenses-squoosh` (sin puertos públicos, sin cuota). Actions la compila desde el commit fijado en `SQUOOSH_REF` (`.github/workflows/deploy.yml`).
- JPEG → MozJPEG calidad 75, máx. 2400 px de ancho. PNG/WebP/AVIF conservan formato. Solo se reemplaza si la versión optimizada pesa menos.
- Si la API falla, la imagen se sube sin optimizar (nunca bloquea). Revisar: `docker logs markenses-backend | grep squoosh`.
- Ajustes en `deploy/docker-compose.yml` (`SQUOOSH_*`).

**SEO:**
- `https://markenses.com.gt/sitemap.xml` y `/robots.txt` los genera Strapi (`backend/src/api/seo`) con las publicaciones publicadas; Nginx los expone desde `deploy/nginx/markenses-frontend-spa.conf`.
- Bots de WhatsApp/Facebook/X/LinkedIn/Telegram reciben HTML con Open Graph (título, descripción, imagen) en `/` y `/propiedad/:slug`.
- En Strapi: **Configuración del sitio** (títulos, Analytics GA4, verificación Google/Bing, redes, dirección) y en cada **Publicación** título/descripción SEO opcionales.
- Tras publicar: registrar el sitio en Google Search Console y enviar `https://markenses.com.gt/sitemap.xml`.

**Imágenes generadas (portadas y posts):** `backend/src/utils/social-images.ts` (sharp + texto en trazos con opentype.js 1.3.4 y Manrope).
- Portada para compartir 1200×630: `/api/seo/og-image/<slug>.jpg` (y `/api/seo/og-image.jpg` del inicio; si en Configuración del sitio hay "Imagen para compartir", se usa esa).
- Posts 1080×1080: `/api/seo/posts/<slug>` (lista) y `/api/seo/posts/<slug>/<n>.jpg?plantilla=<1-5>[&download]`. 1 = anuncio; 2..N = foto + franja de contacto.
- Plantillas (`POST_TEMPLATES`): 1 Impacto, 2 Editorial, 3 Oportunidad, 4 Mosaico, 5 Elegante. Para agregar una: crear `coverX`/`photoX` y sumarla a `covers`, `photos` y `POST_TEMPLATES`.
- En Strapi aparecen en el panel lateral **Posts para redes sociales** al editar una publicación (solo publicaciones publicadas).
- No actualizar `opentype.js` a 2.x: deforma letras como la "O".
- Facebook guarda en caché la vista previa: tras cambiar una publicación, usar "Volver a extraer" en https://developers.facebook.com/tools/debug/.

---

## 9. Checklist para cada cambio (IA o humano)

- [ ] Diagnostiqué el problema (local, o producción en solo lectura).
- [ ] Apliqué el cambio **solo en local** y lo probé (`npm run dev` / `npm run build`).
- [ ] `git status` no muestra `.env`, llaves, `.db` ni respaldos.
- [ ] `git commit` con mensaje claro + `git push origin main`.
- [ ] La pestaña **Actions** de GitHub terminó en verde.
- [ ] Verifiqué en producción que el cambio funciona.
