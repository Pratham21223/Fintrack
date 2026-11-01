# AGENTS.md

Instructions for AI coding agents working in this repository. Read this before
changing code, tests, Docker files, or CI.

## What this repository is

FinTrack is a full-stack fintech dashboard with role-based access control.

| Path        | Stack                                                                 |
| ----------- | --------------------------------------------------------------------- |
| `backend/`  | Node.js, Express 5, Mongoose 9, MongoDB, Redis, JWT, Jest + Supertest |
| `frontend/` | React 19, Vite 8, React Router 7, Tailwind 4, Axios, Recharts, Vitest |
| `docs/`     | Separate Vite + React documentation site                              |
| root        | Docker Compose, root npm scripts, CI workflow                         |

The app has three roles:

- `viewer` — can view transactions only.
- `analyst` — viewer permissions + dashboard analytics.
- `admin` — everything, including user management and transaction writes.

## Quick commands

Run everything from the repository root unless noted.

| Task                            | Command                                                        |
| ------------------------------- | -------------------------------------------------------------- |
| Install all dependencies        | `npm run install:all`                                          |
| Start full stack in Docker      | `npm run dev` → http://localhost:5173                          |
| Start in background             | `npm run dev:detached`                                         |
| Seed demo data                  | `npm run seed`                                                 |
| Follow app logs                 | `npm run logs`                                                 |
| Stop dev stack                  | `npm run down`                                                 |
| Stop and delete volumes         | `npm run clean`                                                |
| Production stack                | `npm start` → http://localhost:8080                            |
| Stop production stack           | `npm run stop`                                                 |
| Lint backend + frontend         | `npm run lint`                                                 |
| Test backend + frontend         | `npm test`                                                     |
| Test with coverage              | `npm run test:coverage`                                        |
| Backend only                    | `npm --prefix backend test` / `npm --prefix backend run lint`  |
| Frontend only                   | `npm --prefix frontend test` / `npm --prefix frontend run lint` |

Prerequisites: Node.js 24 (Node 20+ works), npm 11, Docker Engine with Compose
v2.24+ (`docker-compose.dev.yml` uses the `!override` YAML tag).

Host ports can be changed in a root `.env` (copy `.env.example`):

```env
JWT_SECRET=...
BACKEND_PORT=3000
FRONTEND_DEV_PORT=5173
FRONTEND_PORT=8080
```

`npm run dev` attaches only to backend and frontend logs. Use `npm run logs` or
`docker compose ... logs -f mongo` when debugging MongoDB/Redis.

## Architecture

### Backend

Entry point: `backend/index.js`.

- Builds the Express app and exports it.
- Only connects to MongoDB, Redis, and starts listening when executed directly
  (`require.main === module`). Keep this split so integration tests can import
  the app without opening network connections.
- `app.set("trust proxy", 1)` is required so rate limiting sees the real client
  IP behind Vercel, nginx, or Docker.
- Middleware order: `cors` → `helmet` → `/health` → `morgan` → JSON body parser
  → rate limiter → routes → error handler.
- `/health` and `/api/health` intentionally sit before the logger and rate
  limiter so Docker/Vercel health checks do not spam logs or consume the request
  budget.

Container entry point: `backend/index.js`, built by `Dockerfile.vercel`.

- `Dockerfile.vercel` builds the frontend and docs, installs backend production
  dependencies, copies the static builds into `backend/public`, and runs
  `node backend/index.js`.
- The same Express app serves `/api/*`, the dashboard SPA from `backend/public`,
  and the docs site from `backend/public/docs`.
- Vercel routes container traffic to port `80` by default (or the project's
  `PORT` variable). `Dockerfile.vercel` sets `PORT=80`, and the app uses
  `process.env.PORT` when present, falling back to `config.server.port`.
- MongoDB and Redis are **not** in the image. Point `MONGO_URL` and `REDIS_URL`
  at managed services in the Vercel project settings.
- `PUBLIC_DIR` can override the static directory; tests use it to mount a
  temporary build.

Configuration:

- `backend/config/index.js` merges built-in defaults with `config/default.yaml`
  and `config/${NODE_ENV}.yaml`. The built-in defaults keep the app bootable if
  the YAML files are missing.
- `server.port`, logging, cache TTL, JWT expiry, and rate limits live in YAML.
- Secrets and service URLs come from environment variables:
  `MONGO_URL`, `REDIS_URL`, `JWT_SECRET`.
- `PORT` overrides `server.port` when set (Vercel containers, PaaS).
- `backend/utils/logger.js` logs to stdout on Vercel/Lambda and tolerates a
  read-only filesystem. Do not reintroduce an unconditional log-file write.

Request flow conventions:

- Controllers are `async (req, res, next)` and wrap work in `try/catch`,
  forwarding failures with `next(err)`.
- Successful JSON responses use `{ success: true, message?, data?, pagination? }`.
- Errors use `{ success: false, message }` or the validation shape
  `{ success: false, message: "Validation failed", errors: [{ field, message }] }`.
- Use `utils/apiError.js` for errors that need a specific status code.
- Never return password fields; user queries select `-password`.

API surface:

| Method | Route                            | Access          |
| ------ | -------------------------------- | --------------- |
| GET    | `/health`                        | public          |
| GET    | `/api/health`                    | public          |
| POST   | `/api/auth/register`             | public          |
| POST   | `/api/auth/login`                | public          |
| GET    | `/api/auth/profile`              | authenticated   |
| GET    | `/api/transactions`              | authenticated   |
| GET    | `/api/transactions/:id`          | authenticated   |
| POST   | `/api/transactions`              | admin           |
| PUT    | `/api/transactions/:id`          | admin           |
| DELETE | `/api/transactions/:id`          | admin           |
| GET    | `/api/users`                     | admin           |
| PATCH  | `/api/users/:id/role`            | admin           |
| PATCH  | `/api/users/:id/status`          | admin           |
| GET    | `/api/dashboard/summary`         | analyst, admin  |
| GET    | `/api/dashboard/category-breakdown` | analyst, admin |
| GET    | `/api/dashboard/monthly-trend`   | analyst, admin  |
| GET    | `/api/dashboard/recent`          | analyst, admin  |

Data model:

- `User`: name, unique email, hashed password (`pre("save")`), role enum,
  `isActive`, timestamps. `comparePass()` checks passwords.
- `Transaction`: amount ≥ 0.01, type `income|expense`, category, description,
  date, `createdBy` (User ref), `isDeleted` (soft delete), timestamps.

Important invariants:

- Transactions are **soft-deleted** (`isDeleted: true`); do not hard-delete them.
- All reads must filter `isDeleted: false`.
- Creating, updating, or deleting a transaction must call
  `invalidateDashboardCache()`.
- Dashboard reads use Redis through `utils/cache.js`; when Redis is unavailable
  the app must continue without caching.
- Admins cannot change their own role or deactivate their own account.

### Frontend

- `src/context/AuthContext.jsx` owns session state (`user`, `token`, `loading`,
  `login`, `register`, `logout`, `hasRole`). It restores sessions from
  `localStorage` and validates them with `GET /auth/profile`.
- `src/api/axios.js` is the only HTTP client. It uses
  `import.meta.env.VITE_API_URL || "/api"`, attaches the bearer token, and clears
  the session on `401`.
- `ProtectedRoute` handles authentication and role checks; `RoleGate` hides UI
  for unauthorised roles.
- `vite.config.js` proxies `/api` to `http://localhost:3000` locally and to
  `http://backend:3000` in Docker via `VITE_API_PROXY_TARGET`.
- Production builds are served by nginx (`frontend/nginx.conf`), which also
  proxies `/api` to the backend.
- In the Vercel container, the frontend is served by the backend at the same
  origin, so the default `/api` base URL works without CORS or rewrites.
  `VITE_API_URL` can still override it for separate deployments.
- Do not hardcode backend hostnames in components or pages; go through the
  `API` module.

### Docs site

`docs/` is a separate Vite app. In the Vercel container it is built with
`VITE_BASE_PATH=/docs/` and served from `/docs` by Express. Its ESLint config
currently reports pre-existing React hook violations, so CI builds it without
running its linter.

## Testing

### Backend

- Framework: Jest + Supertest. Config: `backend/jest.config.js`.
- Tests live in `backend/tests/` and mirror the source tree.
- Tests mock Mongoose models, Redis, JWT, and bcrypt. **No live MongoDB or Redis
  is required.**
- Shared request/response helpers: `backend/tests/helpers/mocks.js`
  (`createReq`, `createRes`, `createNext`).
- `backend/tests/app.test.js` imports the Express app directly; keep
  `backend/index.js` free of side effects at import time.
- Run: `npm --prefix backend test`
- Coverage: `npm --prefix backend run test:coverage`

### Frontend

- Framework: Vitest + Testing Library + jsdom. Config: `frontend/vitest.config.js`.
- Setup file: `frontend/src/test/setup.js` (jest-dom matchers, cleanup,
  localStorage reset).
- Tests are colocated with source as `*.test.jsx` / `*.test.js`.
- Mock the `API` module (`../api/axios`) at the boundary; do not make real HTTP
  calls.
- Prefer `userEvent` over `fireEvent` for interactions. Use `findBy*`/`waitFor`
  for async UI.
- Run: `npm --prefix frontend test`
- Coverage: `npm --prefix frontend run test:coverage`

When changing behaviour, add or update a test in the same area. Do not lower
coverage just to make a test pass, and do not assert implementation details when
a user-visible assertion is possible.

## CI

Workflow: `.github/workflows/ci.yml`. It runs on every push, pull request, and
manual dispatch.

Jobs:

1. **Backend** — `npm ci`, lint, tests with coverage, upload coverage artifact.
2. **Frontend** — `npm ci`, lint, tests with coverage, production build, upload
   coverage artifact.
3. **Docs** — `npm ci`, production build.
4. **Vercel** — validates the root `vercel.json` container config and checks
   that `Dockerfile.vercel` exists.
5. **Docker** — validates both Compose files, builds production images, and
   builds the Vercel container image after backend and frontend pass.

Before pushing, reproduce CI locally:

```bash
npm run lint
npm test
npm run test:coverage
npm --prefix frontend run build
docker compose config --quiet
docker compose build
```

## Docker

| File                       | Purpose                                                        |
| -------------------------- | -------------------------------------------------------------- |
| `docker-compose.yml`       | Production stack: MongoDB, Redis, backend, nginx frontend      |
| `docker-compose.dev.yml`   | Dev overrides: bind mounts, nodemon, Vite, port 5173           |
| `backend/Dockerfile`       | `development` and `production` targets                         |
| `frontend/Dockerfile`      | `development` and production nginx targets                     |
| `frontend/nginx.conf`      | SPA fallback + `/api` proxy                                    |

- MongoDB and Redis are internal-only; they do not publish host ports.
- Data lives in `mongo_data` and `redis_data` volumes.
- `npm run clean` removes containers **and volumes** (fresh database).
- Production backend runs as the non-root `node` user and writes logs to
  `/app/logs`.
- Docker health checks hit `GET /health`; keep that endpoint fast and dependency
  free.

## Vercel deployment

The whole app deploys as **one Vercel project** using the Container runtime:

- `Dockerfile.vercel` builds the dashboard, docs, and API into one image.
- `vercel.json` sets `"framework": "container"`.
- Vercel routes container traffic to port `80` by default; the image sets
  `PORT=80`. The Express server listens on `process.env.PORT`.
- The dashboard is served at `/`, the docs at `/docs`, and the API at `/api`.
- MongoDB and Redis are external managed services. Required env vars:
  `MONGO_URL`, `JWT_SECRET`; optional: `REDIS_URL`.

Do not reintroduce per-app `backend/vercel.json`, `frontend/vercel.json`, or
`docs/vercel.json` files unless the deployment strategy changes back to three
separate projects.

## Conventions and guardrails

- Backend is CommonJS, double quotes, semicolons, 2-space indentation.
- Frontend is ESM with functional components and hooks; follow the existing
  Tailwind class style.
- Keep API response shapes and status codes consistent with neighbouring code.
- Validate request bodies with `express-validator` in route files, then
  `validate` middleware.
- Protect every non-public route with `verifyToken`; add `authorize(...)` for
  role-specific routes.
- Never commit `.env`, secrets, `node_modules`, build output, or coverage output.
- Never hardcode the API base URL or backend hostnames in the frontend.
- Never bypass the soft-delete flag or the dashboard cache invalidation.
- Do not remove health checks or the `/health` route without updating Compose.
- Do not edit generated files (`dist/`, `coverage/`) by hand.
- If a port is already in use, change it via `.env` instead of killing unrelated
  host services.

## Definition of done

- [ ] Behaviour is covered by a new or updated test.
- [ ] `npm run lint` passes (warnings are acceptable; errors are not).
- [ ] `npm test` passes for backend and frontend.
- [ ] `npm --prefix frontend run build` succeeds.
- [ ] Docker-related changes are validated with `docker compose config` and
      `docker compose build`.
- [ ] `vercel.json` and `Dockerfile.vercel` changes are validated with
      `docker build -f Dockerfile.vercel .`.
- [ ] No secrets or generated files were added to git.
- [ ] Docs (`DOCKER.md`, this file, or `docs/`) are updated when commands,
      ports, routes, or architecture change.
