# Deployment Instructions

Qaryati runs as two containers: the API (Node.js 20) and PostgreSQL 15. Two Compose files define two environments.

```mermaid
flowchart LR
    subgraph Host["Docker host"]
        subgraph Dev["docker-compose.yml - development"]
            A1["api<br/>node:20 + nodemon<br/>port 8000"] --> D1[("db<br/>postgres:15<br/>port 5432 published<br/>volume pgdata")]
        end
        subgraph Prod["docker-compose.prod.yml - production-like"]
            A2["api<br/>built from Dockerfile<br/>host port 8001 to 8000"] --> D2[("db<br/>postgres:15<br/>no published port<br/>volume pgdata_prod<br/>health check")]
        end
    end
```

| | Development | Production-like |
|---|---|---|
| Compose file | `docker-compose.yml` | `docker-compose.prod.yml` (project name `qaryati-prodlike`) |
| API image | `node:20` with source mounted | Built from `Dockerfile` (`npm ci`, `prisma generate`, `npm start`) |
| API port | 8000 | 8001 on the host |
| Database volume | `pgdata` | `pgdata_prod` |
| Schema setup | Automatic on start (`prisma db push`) | Manual step (below) |
| Start-up order | `depends_on` | Waits for the database health check |

The production-like environment is meant for verification. It is not a hardened public deployment (see [security.md](security.md)).

## 1. Prerequisites

- Git
- Docker with Docker Compose v2

## 2. Get the code and configure

```bash
git clone https://github.com/SaraMaher99/Qaryati.git
cd Qaryati
cp .env.example .env        # PowerShell: Copy-Item .env.example .env
```

Edit `.env`:

| Variable | Required | Description |
|---|---|---|
| `POSTGRES_PASSWORD` | yes | Database password used by the `db` service |
| `DATABASE_URL` | yes | `postgresql://qaryati:<password>@db:5432/qaryati?schema=public`. The host is `db` (the Compose service name) and the password must match `POSTGRES_PASSWORD` |
| `JWT_SECRET` | yes | Long random string for signing tokens |
| `GEOCODING_USER_AGENT` | yes for geocoding | For example `Qaryati/1.0 (contact: you@example.com)`. Without it the geocoding endpoint returns 503 |
| `CORS_ORIGINS` | yes for browsers | Comma-separated allowed origins, for example `http://localhost:3000` |
| `PORT` | no | Defaults to 8000 inside the container |

## 3. Run the development environment

```bash
docker compose up --build
```

The API container installs dependencies, generates the Prisma client, applies the schema with `npx prisma db push`, and starts `nodemon`.

Check it:

```bash
curl http://localhost:8000/health
# {"status":"ok","version":"v1"}
```

Run the tests locally (needs `npm install` and `npx prisma generate` first), or inside the container:

```bash
npm test
# inside Docker:
docker compose exec api sh -c "node --test tests/*.test.js"
```

```bash
docker compose exec api sh -c "node --test tests/*.test.js"
```

## 4. Run the production-like environment

```bash
docker compose -f docker-compose.prod.yml up --build -d

# first start only: create the tables (the dev file does this automatically)
docker compose -f docker-compose.prod.yml exec api npx prisma db push

curl http://localhost:8001/health
```

The image contains only `src`, `prisma` and the package files, so the tests are not part of it.

## 5. Operations

```bash
# logs (Morgan lines include level, requestId, method, path, status, durationMs)
docker compose -f docker-compose.prod.yml logs -f api

# status
docker compose -f docker-compose.prod.yml ps

# stop, keep data
docker compose -f docker-compose.prod.yml down

# stop and DELETE the database volume
docker compose -f docker-compose.prod.yml down -v
```

Back up and restore the database:

```bash
docker compose -f docker-compose.prod.yml exec db pg_dump -U qaryati qaryati > backup.sql
cat backup.sql | docker compose -f docker-compose.prod.yml exec -T db psql -U qaryati qaryati
```

## 6. Update and roll back

```bash
git pull
docker compose -f docker-compose.prod.yml up --build -d
```

To roll back, check out the previous tag or commit and run the same `up --build` command. Because the schema is applied with `db push` and has no migration history, take a database backup before any release that changes `schema.prisma`.

## 7. Troubleshooting

| Symptom | Likely cause and fix |
|---|---|
| API cannot reach the database | `DATABASE_URL` must use host `db` and the same password as `POSTGRES_PASSWORD`. If the volume was created with another password, recreate it with `down -v` |
| Tables do not exist in the production-like environment | Run the `prisma db push` step in section 4 |
| Geocoding returns 503 "not configured" | Set `GEOCODING_USER_AGENT` and restart the API |
| Browser requests fail with 403 | Add the frontend origin to `CORS_ORIGINS` |
| HTTP 429 | Rate limit reached (100 requests or 5 failed logins per 15 minutes per IP) |
| Port already in use | Another process uses 8000, 8001 or 5432. Stop it or change the published port |

## 8. Checklist before a real production deployment

- Separate `.env` (or secret store) per environment, with strong unique secrets
- HTTPS through a reverse proxy, with Express `trust proxy` configured
- Non-root container user and no published database port
- Migrations with `prisma migrate` instead of `db push`
- Shared store for rate limiting and cache if more than one instance runs
- Log collection and retention outside the container
- Regular database backups and `npm audit` before each release
