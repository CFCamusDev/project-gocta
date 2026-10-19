# Backend GOCTA: Node.js + Express + TypeScript + Prisma
# Contexto de build: raíz del repositorio (ver docker-compose.yml).

FROM node:22-bookworm-slim AS build
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
COPY backend/package.json backend/package-lock.json ./
RUN npm ci
COPY backend/tsconfig.json ./
COPY backend/prisma ./prisma
COPY backend/src ./src
RUN npm run build && npm prune --omit=dev

FROM node:22-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/prisma ./prisma
COPY --chown=node:node backend/package.json ./
COPY docker/backend-entrypoint.sh /usr/local/bin/backend-entrypoint.sh
# Normaliza finales de línea (por si el repo se clonó en Windows) y da permisos de ejecución.
RUN sed -i 's/\r$//' /usr/local/bin/backend-entrypoint.sh && chmod 0755 /usr/local/bin/backend-entrypoint.sh
USER node
EXPOSE 18083
HEALTHCHECK --interval=15s --timeout=5s --start-period=60s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.BACKEND_PORT||18083)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["/usr/local/bin/backend-entrypoint.sh"]
