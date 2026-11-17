#!/bin/sh
# Inicialización automática del backend GOCTA:
#   1. Espera a MariaDB  2. prisma migrate deploy  3. seeders idempotentes  4. inicia la API
set -eu

log()  { echo "[entrypoint] $(date '+%Y-%m-%d %H:%M:%S') $*"; }
fail() { echo "[entrypoint] ERROR: $*" >&2; exit 1; }

[ -n "${DATABASE_URL:-}" ] || fail "DATABASE_URL no está definida. Revise el archivo .env."
[ -n "${JWT_SECRET:-}" ]   || fail "JWT_SECRET no está definida. Revise el archivo .env."

# Extrae host y puerto de mysql://usuario:clave@host:puerto/base
DB_HOSTPORT=$(echo "$DATABASE_URL" | sed -E 's#^[a-z]+://[^@]*@([^/?]+).*#\1#')
DB_HOST=$(echo "$DB_HOSTPORT" | cut -d: -f1)
DB_PORT=$(echo "$DB_HOSTPORT" | awk -F: '{print ($2 == "" ? 3306 : $2)}')
MAX_TRIES="${DB_WAIT_MAX_TRIES:-60}"

log "1/4 Esperando a MariaDB en ${DB_HOST}:${DB_PORT} (máx. ${MAX_TRIES} intentos)..."
i=0
until node -e "
  const s = require('net').connect(${DB_PORT}, '${DB_HOST}');
  s.setTimeout(2000);
  s.on('connect', () => { s.end(); process.exit(0) });
  s.on('error', () => process.exit(1));
  s.on('timeout', () => process.exit(1));
" >/dev/null 2>&1; do
  i=$((i + 1))
  [ "$i" -ge "$MAX_TRIES" ] && fail "MariaDB no respondió tras ${MAX_TRIES} intentos."
  sleep 2
done
log "MariaDB disponible."

log "2/4 Ejecutando migraciones (prisma migrate deploy)..."
attempt=0
until npx --no-install prisma migrate deploy; do
  attempt=$((attempt + 1))
  [ "$attempt" -ge 5 ] && fail "Las migraciones de Prisma fallaron. Revise credenciales y estado de la base de datos."
  log "Reintentando migraciones en 5 s (intento ${attempt}/5)..."
  sleep 5
done
log "Migraciones aplicadas."

if [ "${RUN_SEED:-true}" = "true" ]; then
  log "3/4 Cargando contenido inicial e histórico SGCM 2021-2025..."
  node dist/prisma/seed.js || fail "El seeder falló."
  log "Seeders completados."
else
  log "3/4 RUN_SEED=false: se omiten los seeders."
fi

log "4/4 Iniciando la API en el puerto ${BACKEND_PORT:-18083}..."
exec node dist/src/server.js
