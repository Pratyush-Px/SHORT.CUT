# URL Shortener

A full-stack URL shortener with custom aliases, link expiration, click analytics, and Redis-backed caching — built with Express, PostgreSQL, Redis, and a React + TypeScript frontend.

---

## Features

- **Shorten any URL** — generates a random 7-character short code by default
- **Custom aliases** — request your own short code (e.g. `/my-link`) instead of a random one
- **Custom expiration** — set a link to expire after N days, or leave it permanent
- **Independent ownership per link** — every shortened URL gets its own unique short code and delete token, even if the same destination URL has been shortened before by someone else. No shared/reused links.
- **Delete tokens** — each newly created link returns a one-time secret token required to delete it later (there's no login system, so the token is the only proof of ownership)
- **Redis-backed caching** — redirects are served from Redis on a cache hit, falling back to Postgres on a miss, so repeat clicks stay fast
- **Click analytics** — tracks click count per link, viewable via a stats endpoint
- **Expired-alias reclaiming** — if a custom alias belongs to an expired link, a new request can reclaim that alias instead of being permanently blocked
- **Scheduled cleanup job** — an hourly cron job purges expired links from Postgres automatically
- **Rate limiting** — link creation is capped at 20 requests/minute per IP, backed by Redis so the limit holds even across multiple server instances
- **Local-history frontend** — since there's no login system, the frontend keeps a per-browser history of links you've created (via `localStorage`), with live status checks (active / expired / no longer on server) and a safe local-cleanup flow for dead entries

---

## Tech Stack

| Layer | Tech |
|---|---|
| Backend | Node.js, Express, PostgreSQL, Redis |
| Frontend | React, TypeScript, Vite, Tailwind CSS, Framer Motion |
| Infra (local dev) | Docker Compose (Postgres + Redis containers) |

---

## Prerequisites

- Node.js (v18+)
- Docker Desktop (for Postgres + Redis)
- npm

---

## Setup

### 1. Clone and install dependencies

```bash
git clone <your-repo-url>
cd url-shortener

cd backend
npm install

cd ../frontend
npm install
```

### 2. Start Postgres and Redis (Docker)

From the `backend/` folder:

```bash
cd backend
docker compose up -d
```

This starts two containers:
- `url-shortener-postgres` — Postgres, exposed on host port `5433` (mapped to `5432` inside the container — see note below on port conflicts)
- `url-shortener-redis` — Redis, exposed on host port `6379`

> **Port conflict note:** if you already have a local PostgreSQL install running on your machine, it will also try to use port `5432`, which conflicts with Docker. This project's `docker-compose.yml` maps the container to host port `5433` specifically to avoid that. If you change this mapping, make sure `DATABASE_URL` in your `.env` matches.

Verify both containers are running:
```bash
docker compose ps
```

### 3. Configure environment variables

**Backend** — copy the example file and fill in real values:
```bash
cd backend
cp .env.example .env
```
```env
PORT=3000
BASE_URL=http://localhost:3000
DATABASE_URL=postgresql://postgres:postgres@localhost:5433/url_shortener
REDIS_URL=redis://localhost:6379
```

**Frontend** — copy the example file:
```bash
cd frontend
cp .env.example .env
```
```env
VITE_API_BASE_URL=http://localhost:3000
```

### 4. Create the database and run migrations

```bash
docker exec -it url-shortener-postgres psql -U postgres -c "CREATE DATABASE url_shortener;"

cd backend
docker exec -i url-shortener-postgres psql -U postgres -d url_shortener < src/db/migrations/001_create_urls_table.sql
docker exec -i url-shortener-postgres psql -U postgres -d url_shortener < src/db/migrations/002_add_expiration_and_indexes.sql
docker exec -i url-shortener-postgres psql -U postgres -d url_shortener < src/db/migrations/003_add_delete_token.sql
```

Verify the table was created correctly:
```bash
docker exec -it url-shortener-postgres psql -U postgres -d url_shortener -c "\d urls"
```

### 5. Run the backend

```bash
cd backend
npm run dev
```
Runs on `http://localhost:3000`. On startup you should see confirmation that Postgres is connected, Redis is connected, and the cleanup job is scheduled.

### 6. Run the frontend

```bash
cd frontend
npm run dev
```
Runs on the port Vite prints in the terminal (typically `http://localhost:5173`).

---

## API Reference

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/urls` | Create a short URL (`url`, optional `customAlias`, optional `expiresInDays`) |
| `GET` | `/:shortCode` | Redirect to the original URL |
| `GET` | `/api/urls/:shortCode/stats` | Get click count and metadata for a short URL |
| `DELETE` | `/api/urls/:shortCode` | Delete a short URL (requires `x-delete-token` header) |

**Example — create a short URL:**
```bash
curl -X POST http://localhost:3000/api/urls \
  -H "Content-Type: application/json" \
  -d '{"url": "https://example.com/some/long/path", "customAlias": "my-link", "expiresInDays": 7}'
```

**Response:**
```json
{
  "shortCode": "my-link",
  "shortUrl": "http://localhost:3000/my-link",
  "originalUrl": "https://example.com/some/long/path",
  "createdAt": "2026-07-19T10:00:00.000Z",
  "expiresAt": "2026-07-26T10:00:00.000Z",
  "deleteToken": "V1StGXR8_Z5jdHi6B-myT"
}
```

> Save the `deleteToken` — it's the only way to delete this link later, and it's only ever shown once, at creation time.

---

## Stopping / Resetting

Stop the containers (keeps data):
```bash
docker compose down
```

Stop and wipe all data:
```bash
docker compose down -v
```

Wipe just the URLs table without touching containers:
```bash
docker exec -it url-shortener-postgres psql -U postgres -d url_shortener -c "TRUNCATE TABLE urls;"
docker exec -it url-shortener-redis redis-cli FLUSHALL
```