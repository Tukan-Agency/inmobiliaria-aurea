# syntax=docker/dockerfile:1
# ---------- Etapa 1: dependencias + build del panel ----------
FROM node:22-bookworm-slim AS build
WORKDIR /app
ENV NODE_ENV=production

# Herramientas por si better-sqlite3/sharp necesitan compilar
RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 make g++ \
 && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci --include=dev

COPY . .
RUN npm run build \
 && npm prune --omit=dev \
 && npm cache clean --force

# ---------- Etapa 2: imagen final mínima ----------
FROM node:22-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=1337 \
    DATABASE_CLIENT=sqlite \
    DATABASE_FILENAME=data/data.db

COPY --from=build --chown=node:node /app /app
RUN mkdir -p /app/data /app/public/uploads \
 && chown -R node:node /app/data /app/public/uploads

# Nunca correr como root dentro del contenedor
USER node
EXPOSE 1337

HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:1337/_health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["npm", "run", "start"]
