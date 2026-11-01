# Running the app with Docker

The whole stack runs in containers: React frontend, Express backend, MongoDB and
Redis. You do **not** need Node, MongoDB or Redis installed on the host.

## Quick start

```bash
# optional: set a real secret (defaults to a dev-only value)
cp .env.example .env

npm run dev
```

`npm run dev` builds the images (if needed) and starts:

| Service  | URL                     | Notes                                  |
| -------- | ----------------------- | -------------------------------------- |
| Frontend | http://localhost:5173   | Vite dev server with hot reload        |
| Backend  | http://localhost:3000   | Express API (`/api/...`, `/health`)    |
| MongoDB  | internal only           | `mongo:27017`, data in `mongo_data`    |
| Redis    | internal only           | `redis:6379`, data in `redis_data`     |

Load demo data (admin/analyst/viewer users and transactions):

```bash
npm run seed
```

Demo credentials after seeding:

- `admin@test.com` / `admin123`
- `analyst@test.com` / `analyst123`
- `viewer@test.com` / `viewer123`

## Commands

| Command                 | What it does                                              |
| ----------------------- | --------------------------------------------------------- |
| `npm run dev`           | Build and run the development stack (foreground)          |
| `npm run dev:detached`  | Same, but in the background                               |
| `npm run logs`          | Follow logs of all services                               |
| `npm run ps`            | Show container status                                     |
| `npm run seed`          | Seed MongoDB from inside the backend container            |
| `npm run down`          | Stop containers (keeps MongoDB/Redis data)                |
| `npm run clean`         | Stop containers and delete volumes (fresh database)       |
| `npm run build`         | Build all images without starting them                    |
| `npm start`             | Build and run the production stack in the background      |
| `npm run stop`          | Stop the production stack                                 |
| `npm run prod:logs`     | Follow production logs                                    |
| `npm run seed:prod`     | Seed the production database                              |
| `npm run lint`          | Lint backend and frontend on the host (Node required)     |
| `npm test`              | Run backend and frontend tests on the host (Node required) |

Production mode serves the compiled frontend through nginx at
**http://localhost:8080**; nginx proxies `/api` to the backend container.

## How it fits together

- `docker-compose.yml` – base/production stack (multi-stage production images).
- `docker-compose.dev.yml` – development overrides: source bind mounts, nodemon
  and Vite dev server, port 5173.
- `backend/Dockerfile` – `development` stage (nodemon) and `production` stage
  (runtime dependencies only, non-root user).
- `frontend/Dockerfile` – `development` stage (Vite) and `production` stage
  (static build served by nginx).
- `frontend/nginx.conf` – SPA fallback plus `/api` reverse proxy.
- MongoDB and Redis are only reachable inside the Compose network by default.

The frontend always calls the API through a relative `/api` URL. In development
Vite proxies it to `http://backend:3000`; in production nginx proxies it to the
same service. This avoids CORS and hardcoded hostnames.

## Configuration

Compose reads a root `.env` file. Available variables:

| Variable           | Default      | Purpose                                |
| ------------------ | ------------ | -------------------------------------- |
| `JWT_SECRET`       | dev-only     | **Set a strong value outside local dev** |
| `BACKEND_PORT`     | `3000`       | Host port for the backend              |
| `FRONTEND_DEV_PORT`| `5173`       | Host port for the Vite dev server      |
| `FRONTEND_PORT`    | `8080`       | Host port for nginx in production mode |

If a port is already used on your machine (for example a local Vite server),
override it:

```bash
FRONTEND_DEV_PORT=5174 npm run dev
```

Backend and frontend container-to-container traffic always uses the Compose
service names (`mongo`, `redis`, `backend`), so changing host ports does not
break anything.

## Troubleshooting

- **Port already allocated** – another process uses the port. Change it with the
  variables above or stop the local process.
- **Code changes not reloading** – both services use bind mounts; make sure the
  stack was started with `npm run dev` (not `npm start`).
- **Start completely fresh** – `npm run clean && npm run dev`.
- **Rebuild after dependency changes** – `npm run dev` rebuilds automatically
  (`--build`). If a named `node_modules` volume holds stale packages, run
  `npm run clean` once.
- Requires Docker Engine with Compose v2.24+ (the dev file uses the `!override`
  YAML tag).

## Deploying without Docker Compose

Vercel can run the whole app as a single container image. `Dockerfile.vercel`
builds the dashboard, docs, and API into one image, and `vercel.json` selects
Vercel's Container runtime. MongoDB and Redis are external managed services
(MongoDB Atlas / Upstash); they are not part of the image.

See the [Vercel deployment section](README.md#deployment) in the main README for
environment variables, deployment steps, and container limits.
