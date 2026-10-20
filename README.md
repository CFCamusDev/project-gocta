# GOCTA — Plataforma web y Sistema de Gestión del Conocimiento

Prototipo académico funcional basado en el trabajo **Sistema de Gestión del Conocimiento basado en Machine Learning para el Sistema de Gestión de Citas Médicas del Centro Médico GOCTA**.

La aplicación diferencia tres conceptos:

- **GOCTA:** organización presentada en el sitio público.
- **SGCM:** sistema externo que gestiona citas médicas. **No** se implementa ni se administra desde esta aplicación.
- **SGC:** módulo que documenta incidentes técnicos del SGCM, valida tarjetas de conocimiento y publica soluciones aprobadas en un runbook interno.

Además, se separan claramente:

- **Blog público:** artículos institucionales publicados (`/blog`).
- **Runbook interno:** conocimiento técnico validado, solo para usuarios autenticados (`/admin/runbook`).

> No se almacenan datos clínicos, pacientes ni historias clínicas.

## Arquitectura

```
┌──────────────┐  18082:80   ┌───────────────────────┐
│  Navegador   │ ──────────► │ frontend (Nginx + SPA)│──┐ /api (proxy opcional)
└──────┬───────┘             └───────────────────────┘  │
       │ VITE_API_URL            18083:18083            ▼
       └───────────────────────► ┌──────────────────────────────┐
                                 │ backend (Express + TS + Prisma)│
                                 └──────────────┬───────────────┘
                                                │ red interna Docker (sin puerto publicado)
                                         ┌──────▼──────┐
                                         │ MariaDB 11.4│ volumen mariadb_data
                                         └─────────────┘
```

| Carpeta / archivo | Contenido |
| --- | --- |
| `src/` | Frontend React + Vite + Tailwind (landing, blog, panel, editor Markdown, SGC) |
| `src/services/api.ts` | Capa de servicios reutilizable para consumir el API |
| `backend/src/` | API REST Express + TypeScript |
| `backend/prisma/schema.prisma` | Modelo de datos |
| `backend/prisma/migrations/` | Migraciones versionadas |
| `backend/prisma/seed.ts` | Seeder idempotente (lógica en `backend/src/seed/`) |
| `Dockerfile` | Build multietapa del frontend (Vite → Nginx) |
| `backend/Dockerfile` | Build multietapa del backend |
| `docker/backend-entrypoint.sh` | Espera MariaDB → `prisma migrate deploy` → seeders → API |
| `nginx/default.conf` | SPA, caché de estáticos, cabeceras y proxy `/api` |
| `docker-compose.yml` | Stack compatible con Portainer |

## 1. Clonar el repositorio

```bash
git clone https://github.com/CFCamusDev/project-gocta.git
cd project-gocta
```

## 2. Crear el archivo `.env`

```bash
cp .env.example .env
```

Edite `.env` y reemplace **todos** los valores `CAMBIAR_*`:

| Variable | Uso |
| --- | --- |
| `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_ROOT_PASSWORD` | Inicialización de MariaDB |
| `DATABASE_URL` | Conexión de Prisma. En Docker el host es `mariadb`. Debe coincidir con las credenciales anteriores |
| `JWT_SECRET` | Firma de tokens. Genere uno con `openssl rand -hex 48` |
| `JWT_EXPIRES_IN` | Duración de la sesión (por defecto `8h`) |
| `BACKEND_PORT` | Puerto interno del API (`18083`) |
| `CORS_ORIGINS` | Orígenes permitidos, separados por coma |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `ADMIN_NAME` | Administrador inicial creado por el seeder |
| `RUN_SEED` | `true` para ejecutar seeders al iniciar |
| `VITE_API_URL` | URL pública del API embebida en el build del frontend |

Evite los caracteres `@ : / ? # %` en `MYSQL_PASSWORD`, o codifíquelos en `DATABASE_URL`. Si omite `DATABASE_URL`, el compose la construye a partir de las variables `MYSQL_*`.

**Producción (techinnovats):**

```env
VITE_API_URL=http://api-gocta.techinnovats.com
CORS_ORIGINS=http://gocta.techinnovats.com,https://gocta.techinnovats.com
```

`VITE_API_URL` se embebe al compilar: si la cambia, reconstruya la imagen del frontend. Si la deja vacía, el frontend usa rutas relativas `/api` resueltas por el proxy Nginx del contenedor `frontend`.

## 3. Desplegar con Portainer (Stack)

1. En Portainer: **Stacks → Add stack**.
2. Elija **Repository**, URL `https://github.com/CFCamusDev/project-gocta.git`, referencia `refs/heads/main`, archivo `docker-compose.yml`.
   (Alternativa: **Web editor** pegando `docker-compose.yml`; en ese caso el servidor necesita acceso al código para los `build`, por lo que se recomienda la opción Repository).
3. En **Environment variables** añada las variables del `.env.example` con sus valores reales (o use **Load variables from .env file**).
4. Pulse **Deploy the stack**. Portainer construye las imágenes, MariaDB pasa a `healthy`, el backend aplica migraciones y seeders, y luego arranca el frontend.
5. Para actualizar: **Pull and redeploy** (marque *Re-pull image and redeploy* / rebuild).

El compose no contiene credenciales: si falta una variable obligatoria (`MYSQL_*`, `JWT_SECRET`), el despliegue falla con un mensaje claro.

Para publicar con los dominios, configure su proxy inverso (Nginx Proxy Manager, Traefik, etc.):

- `gocta.techinnovats.com` → `http://SERVIDOR:18082`
- `api-gocta.techinnovats.com` → `http://SERVIDOR:18083`

## 4. Levantar localmente con Docker Compose

```bash
cp .env.example .env   # y edite los valores
docker compose up -d --build
docker compose ps
docker compose logs -f backend
```

Detener (conservando datos): `docker compose down`. Borrar también la base de datos: `docker compose down -v`.

### Desarrollo sin Docker

```bash
# Backend (requiere un MariaDB accesible; ajuste DATABASE_URL a localhost)
cd backend
npm install
npx prisma migrate deploy
npm run seed
npm run dev            # http://localhost:18083

# Frontend (en otra terminal, en la raíz)
pnpm install
pnpm dev               # http://localhost:5173 (proxy /api → 18083 si VITE_API_URL está vacío)
```

## 5. URLs resultantes

| Servicio | URL |
| --- | --- |
| Frontend | `http://SERVIDOR:18082` |
| Backend / healthcheck | `http://SERVIDOR:18083/health` |
| Producción frontend | `http://gocta.techinnovats.com/` |
| Producción API | `http://api-gocta.techinnovats.com/` |

Mapeos de puertos: frontend `18082:80`, backend `18083:18083`. MariaDB **no** publica puertos al host.

## 6. Credenciales demostrativas

- Usuario: `admin`
- Contraseña: `gocta2026` (valor por defecto de `ADMIN_PASSWORD`)

La contraseña se guarda con **bcrypt**. El seeder solo la usa al crear el usuario por primera vez; cambiar `ADMIN_PASSWORD` después no modifica un usuario existente. **Cámbiela antes de exponer el sistema.**

## API REST

Respuestas JSON con forma `{ "data": ... }`. Errores: `{ "error": { "code", "message", "details" } }` con códigos HTTP coherentes (400 validación, 401, 403, 404, 409 conflicto, 500).

### Públicos

| Método | Ruta | Descripción |
| --- | --- | --- |
| GET | `/health` | Estado del API y de la base de datos |
| GET | `/api/blog/posts?q=&category=&order=new\|old&page=1&limit=6` | Solo artículos publicados, con búsqueda, categoría, orden y paginación (`meta`) |
| GET | `/api/blog/posts/:slug` | Artículo publicado + `related` |
| GET | `/api/blog/categories` | Categorías con conteo de publicados |
| GET | `/api/site-settings` | Contenido editable de la landing |
| POST | `/api/contact-messages` | `{ name, email, message }` |

### Comentarios del blog y lectores

| Método | Ruta | Descripción |
| --- | --- | --- |
| GET | `/api/blog/posts/:slug/comments` | Solo comentarios **aprobados** (sin correo del autor) |
| POST | `/api/blog/posts/:slug/comments` | Invitado: `{ authorName, authorEmail, content }`. Lector autenticado (Bearer de lector): `{ content }`. Siempre queda `PENDING` |
| POST | `/api/readers/register` | `{ name, email, password }` → `{ token, reader }` |
| POST | `/api/readers/login` | `{ email, password }` → `{ token, reader }` |
| GET | `/api/readers/me` | Lector del token |

Los lectores son una tabla independiente de los administradores, y los tokens llevan un tipo (`admin` / `reader`): un token de lector no da acceso al panel. El formulario incluye un campo trampa (honeypot) contra spam básico.

### Autenticación

| Método | Ruta | Descripción |
| --- | --- | --- |
| POST | `/api/auth/login` | `{ username, password }` → `{ token, user }` |
| GET | `/api/auth/me` | Usuario del token |

### Administración (`Authorization: Bearer <token>`)

| Método | Ruta | Descripción |
| --- | --- | --- |
| GET/POST | `/api/admin/posts` | Listar (`?q=&status=DRAFT\|PUBLISHED`) / crear |
| GET/PUT/DELETE | `/api/admin/posts/:id` | Obtener / actualizar / eliminar |
| POST | `/api/admin/posts/:id/publish` · `/unpublish` | Publicar / retirar |
| GET/POST | `/api/admin/categories` | Listar / crear |
| PUT/DELETE | `/api/admin/categories/:id` | Renombrar / eliminar (409 si tiene artículos) |
| GET/PUT | `/api/admin/site-settings` | Contenido de la landing |
| GET/DELETE | `/api/admin/contact-messages[/:id]` | Mensajes recibidos |
| GET/POST | `/api/admin/incidents` | Incidentes técnicos |
| GET/PUT/DELETE | `/api/admin/incidents/:id` | (renombrar el ID actualiza tarjetas en cascada) |
| GET/POST | `/api/admin/knowledge-cards` | Tarjetas (`?status=`) |
| GET/PUT/DELETE | `/api/admin/knowledge-cards/:id` | |
| POST | `/api/admin/knowledge-cards/:id/approve\|correct\|review\|reject` | Flujo de validación humana (registra validador y fecha) |
| GET | `/api/admin/runbook?q=&module=` | **Solo tarjetas aprobadas**; busca en síntomas, causas, acciones y módulos |
| GET | `/api/admin/alerts` | Alertas demostrativas |
| GET | `/api/admin/comments?status=PENDING\|APPROVED\|REJECTED&q=` | Moderación de comentarios |
| POST | `/api/admin/comments/:id/approve\|reject\|pending` | Aprobar (se publica), rechazar o devolver a pendiente |
| DELETE | `/api/admin/comments/:id` | Eliminar comentario |
| GET | `/api/admin/backup/export` | Respaldo JSON (sin usuarios ni contraseñas) |
| POST | `/api/admin/backup/import` | Importa respaldo (rol ADMIN). Acepta también respaldos de la versión anterior basada en localStorage |
| POST | `/api/admin/backup/reset` | Restablece el contenido demostrativo (rol ADMIN) |

## 7. Crear una nueva migración

1. Modifique `backend/prisma/schema.prisma`.
2. Con un MariaDB de desarrollo accesible (`DATABASE_URL` apuntando a él):

   ```bash
   cd backend
   npx prisma migrate dev --name descripcion_del_cambio
   ```

3. Confirme la carpeta generada en `backend/prisma/migrations/` en el repositorio.
4. Migraciones existentes: `20261019000000_init` (modelo base) y `20261020000000_blog_comments` (tablas `Reader` y `Comment`).
5. En producción se aplica automáticamente con `prisma migrate deploy` al reiniciar el backend. **No** use `prisma db push` en producción.

## 8. Ejecutar seeders manualmente

```bash
docker compose exec backend node dist/prisma/seed.js
```

El seeder es idempotente: usa `upsert`, no sobrescribe cambios y registra en la tabla `SeedState` que el contenido demostrativo ya se aplicó, de modo que los registros eliminados desde el panel no reaparecen en cada reinicio. Inserta: administrador, contenido de la landing, 6 categorías, 4 artículos iniciales, incidentes INC-01 a INC-07, 5 tarjetas demostrativas y 2 alertas demostrativas. Para volver al estado inicial use **Configuración → Restablecer demo**.

## 9. Seguridad: limitaciones y recomendaciones

- Use HTTPS en producción (terminación TLS en el proxy inverso) y actualice `CORS_ORIGINS` / `VITE_API_URL` a `https://`.
- Cambie `ADMIN_PASSWORD`, `MYSQL_*` y use un `JWT_SECRET` largo y aleatorio. No suba `.env` al repositorio.
- El token JWT se guarda en `localStorage` del navegador (solo la sesión, no datos de negocio); es vulnerable a XSS. El Markdown se renderiza con `rehype-sanitize`, pero para producción real considere cookies `HttpOnly`.
- No hay limitación de intentos de login ni de envío de comentarios (rate limiting), recuperación de contraseña ni gestión de usuarios desde la interfaz.
- MariaDB no se expone al host; si necesita acceso, use `docker compose exec mariadb mariadb -u ... -p` o un túnel SSH.
- Realice respaldos periódicos del volumen `mariadb_data` (p. ej. `mariadb-dump`), además del respaldo JSON.
- Las alertas, niveles de confianza y gráficos son **demostrativos**: no hay monitoreo real (Prometheus/Loki) ni modelos de ML (Isolation Forest, TF-IDF) en ejecución.

## Verificación realizada

1. Build del frontend (`pnpm build`) y lint sin errores.
2. Build del backend TypeScript (`npm run build`).
3. `prisma validate` correcto.
4. `docker compose up -d --build`: los tres servicios en ejecución.
5. MariaDB `healthy`; backend `healthy`.
6. `prisma migrate deploy` aplicó `20261019000000_init`.
7. Seeders ejecutados; al reiniciar: "ya aplicado previamente: sin cambios" (conteos idénticos).
8. `GET /health` → `{"status":"ok","database":"up"}`.
9. Los 4 artículos seed aparecen en `/api/blog/posts` y en `/blog`.
10. Un borrador devuelve 404 y no aparece en el listado público.
11. Crear y publicar un artículo desde admin lo hace visible públicamente.
12. Aprobar TC-04 lo agrega al runbook; rechazarlo lo retira.
13. Puertos: `0.0.0.0:18082->80`, `0.0.0.0:18083->18083`; MariaDB sin puerto publicado.
14. `docker compose down` + `up`: artículos, tarjetas y estados persisten en el volumen.
