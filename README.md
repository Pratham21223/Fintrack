# FinTrack — Full-Stack Finance Dashboard

A role-based financial records management system with dashboard analytics, built
with the MERN stack. The repository contains the API, the React dashboard, an
interactive documentation site, Docker Compose stacks, a CI pipeline, and Vercel
deployment configuration.

| App          | Production URL                              |
| ------------ | ------------------------------------------- |
| Dashboard    | https://fintrack-live.vercel.app/           |
| API          | https://fintrack-be.vercel.app/api          |
| Documentation | https://fintrack-docs.vercel.app/           |

---

## Overview

- **Backend** — REST API with JWT authentication, role-based access control
  (viewer / analyst / admin), transaction CRUD with soft delete, and dashboard
  analytics powered by MongoDB aggregation pipelines.
- **Frontend** — React single-page application with protected routes,
  transaction management (filters, search, pagination), interactive dashboard
  charts, and admin user management.
- **Docs** — Interactive API documentation site with searchable pages, endpoint
  references, concept guides, and architecture walkthroughs.
- **Infrastructure** — Docker Compose for local and production stacks, GitHub
  Actions CI, and a single all-in-one Vercel container deployment.

---

## Tech Stack

| Layer        | Technologies                                                                                         |
| ------------ | ---------------------------------------------------------------------------------------------------- |
| **Backend**  | Node.js, Express 5, MongoDB (Mongoose 9), JWT, bcrypt, express-validator, helmet, morgan, rate-limit |
| **Frontend** | React 19, Vite 8, TailwindCSS 4, React Router 7, Axios, Recharts, Lucide React, React Hot Toast      |
| **Docs**     | React 19, Vite 8, TailwindCSS 4, React Router 7, Lucide React                                        |
| **Testing**  | Jest + Supertest (backend), Vitest + Testing Library + jsdom (frontend)                               |
| **Ops**      | Docker Compose, nginx, GitHub Actions, Vercel                                                        |

---

## Monorepo Structure

```text
fintech/
├── backend/            # Express REST API (Node.js, MongoDB, Redis)
│   ├── config/         # YAML config, MongoDB and Redis connections
│   ├── controllers/    # Auth, transactions, dashboard, users
│   ├── middlewares/    # JWT auth, RBAC, validation
│   ├── models/         # Mongoose schemas
│   ├── routes/         # Express routers
│   ├── tests/          # Jest + Supertest suites
│   └── index.js        # Express app + static SPA/docs serving
├── frontend/           # React SPA (Vite, TailwindCSS, Recharts)
│   ├── src/            # Components, pages, context, API client
│   └── vitest.config.js
├── docs/               # Interactive documentation site
├── .github/workflows/  # CI pipeline
├── Dockerfile.vercel   # All-in-one image for Vercel Container runtime
├── vercel.json         # Vercel container preset
├── docker-compose.yml  # Production stack
├── docker-compose.dev.yml
├── DOCKER.md           # Docker-specific guide
├── AGENTS.md           # Guidance for AI coding agents
└── README.md
```

---

## Features

- **JWT authentication** — Register, login, and profile endpoints with 7-day
  token expiry.
- **Three-tier RBAC** — Viewer, analyst, and admin roles enforced by middleware.
- **Transaction CRUD** — Create, read, update, and soft-delete financial records
  (admin-only mutations).
- **Filtering and search** — Filter by type, category, and date range; search
  descriptions; server-side pagination.
- **Dashboard analytics** — Summary totals, category breakdowns, monthly trends,
  and recent activity via MongoDB aggregation.
- **User management** — Admins can list users, change roles, and toggle active
  status. Admins cannot demote or deactivate themselves.
- **Responsive UI** — Mobile-friendly layout with sidebar navigation and
  role-based menu visibility.
- **Interactive docs** — Searchable documentation site with endpoint cards, code
  blocks, and concept pages.
- **Security** — Helmet headers, rate limiting, input validation, and a global
  error handler.
- **Redis caching** — Dashboard reads are cached when Redis is available and
  gracefully fall back when it is not.
- **Soft deletes** — Transactions are never physically removed; every read
  filters `isDeleted: false`.

---

## Quick Start (Docker — recommended)

Prerequisites: Docker Engine with Compose v2.24+ (the dev file uses the
`!override` YAML tag).

```bash
git clone https://github.com/Pratham21223/Fintech.git
cd fintech

# Optional: set a real JWT secret and change host ports
cp .env.example .env

npm run dev
```

`npm run dev` builds the images and starts:

| Service  | URL                   | Notes                               |
| -------- | --------------------- | ----------------------------------- |
| Frontend | http://localhost:5173 | Vite dev server with hot reload     |
| Backend  | http://localhost:3000 | Express API (`/api/...`, `/health`) |
| MongoDB  | internal only         | `mongo:27017`, data in a volume     |
| Redis    | internal only         | `redis:6379`, data in a volume      |

Seed demo users and transactions:

```bash
npm run seed
```

Stop the stack with `npm run down`. Delete containers **and volumes** with
`npm run clean`.

For production mode:

```bash
npm start          # http://localhost:8080
npm run seed:prod
npm run stop
```

See [DOCKER.md](DOCKER.md) for the full Docker guide.

---

## Manual Local Development

You need Node.js 20+ (24 recommended), npm 11, MongoDB, and optionally Redis.

### Backend

```bash
cd backend
cp .env.example .env      # set MONGO_URL, JWT_SECRET, and optionally REDIS_URL
npm install
npm run seed              # creates demo users and 20 sample transactions
npm run dev               # http://localhost:3000
```

The backend listens on the port in `backend/config/default.yaml` (3000 by
default). Redis is optional: if `REDIS_URL` is missing or unreachable, the API
continues without dashboard caching.

### Frontend

```bash
cd frontend
npm install
npm run dev               # http://localhost:5173
```

Vite proxies `/api` to `http://localhost:3000`. Override the proxy target with
`VITE_API_PROXY_TARGET` if your API runs elsewhere.

### Docs site

```bash
cd docs
npm install
npm run dev               # http://localhost:5174
```

---

## Environment Variables

### Backend (`backend/.env`)

| Variable     | Required | Description                                                        |
| ------------ | -------- | ------------------------------------------------------------------ |
| `MONGO_URL`  | Yes      | MongoDB connection string (local or MongoDB Atlas).                |
| `JWT_SECRET` | Yes      | Secret used to sign JWTs. Use a long random value outside local dev. |
| `REDIS_URL`  | No       | Redis connection string. Caching is disabled when it is missing.   |
| `NODE_ENV`   | No       | `development` or `production`.                                     |

### Root `.env` (Docker Compose)

| Variable            | Default  | Purpose                                   |
| ------------------- | -------- | ----------------------------------------- |
| `JWT_SECRET`        | dev-only | Secret passed to the backend container.   |
| `BACKEND_PORT`      | `3000`   | Host port for the backend.                |
| `FRONTEND_DEV_PORT` | `5173`   | Host port for the Vite dev server.        |
| `FRONTEND_PORT`     | `8080`   | Host port for nginx in production mode.   |

### Frontend (`frontend/.env`)

| Variable                | Default | Description                                                       |
| ----------------------- | ------- | ----------------------------------------------------------------- |
| `VITE_API_URL`          | `/api`  | Overrides the API base URL. Leave unset to use the same-origin proxy. |
| `VITE_API_PROXY_TARGET` | `http://localhost:3000` | Vite dev-server proxy target.                    |

---

## Test Credentials

Run the seed script, then sign in with:

| Email              | Password     | Role    |
| ------------------ | ------------ | ------- |
| `admin@test.com`   | `admin123`   | Admin   |
| `analyst@test.com` | `analyst123` | Analyst |
| `viewer@test.com`  | `viewer123`  | Viewer  |

> These are demo accounts only. Do not seed them into a public production
> database.

---

## Commands

Run these from the repository root unless noted.

| Task                       | Command                                                        |
| -------------------------- | -------------------------------------------------------------- |
| Install backend + frontend | `npm run install:all`                                          |
| Start dev stack            | `npm run dev`                                                  |
| Start dev stack in background | `npm run dev:detached`                                      |
| Follow logs                | `npm run logs`                                                 |
| Show container status      | `npm run ps`                                                   |
| Seed demo data             | `npm run seed`                                                 |
| Stop dev stack             | `npm run down`                                                 |
| Stop and delete volumes    | `npm run clean`                                                |
| Build images               | `npm run build`                                                |
| Start production stack     | `npm start`                                                    |
| Stop production stack      | `npm run stop`                                                 |
| Follow production logs     | `npm run prod:logs`                                            |
| Seed production data       | `npm run seed:prod`                                            |
| Lint backend + frontend    | `npm run lint`                                                 |
| Test backend + frontend    | `npm test`                                                     |
| Test with coverage         | `npm run test:coverage`                                        |
| Backend only               | `npm --prefix backend test` / `npm --prefix backend run lint`  |
| Frontend only              | `npm --prefix frontend test` / `npm --prefix frontend run lint` |

---

## API Endpoints

All endpoints are prefixed with `/api`. Protected routes require
`Authorization: Bearer <token>`.

### Health

| Method | Path          | Auth | Description                              |
| ------ | ------------- | ---- | ---------------------------------------- |
| GET    | `/health`     | No   | Health probe used by Docker and Vercel.  |
| GET    | `/api/health` | No   | Alias that works through the Vercel rewrite. |

### Auth (`/api/auth`)

| Method | Path        | Auth | Description                     |
| ------ | ----------- | ---- | ------------------------------- |
| POST   | `/register` | No   | Create a new user (role=viewer) |
| POST   | `/login`    | No   | Login and receive a JWT token   |
| GET    | `/profile`  | Yes  | Get the current user's profile  |

### Transactions (`/api/transactions`)

| Method | Path   | Auth | Role  | Description                                     |
| ------ | ------ | ---- | ----- | ----------------------------------------------- |
| GET    | `/`    | Yes  | All   | List transactions (filters, search, pagination) |
| GET    | `/:id` | Yes  | All   | Get a single transaction                        |
| POST   | `/`    | Yes  | Admin | Create a new transaction                        |
| PUT    | `/:id` | Yes  | Admin | Update a transaction                            |
| DELETE | `/:id` | Yes  | Admin | Soft-delete a transaction                       |

### Dashboard (`/api/dashboard`)

| Method | Path                  | Auth | Role           | Description                         |
| ------ | --------------------- | ---- | -------------- | ----------------------------------- |
| GET    | `/summary`            | Yes  | Analyst, Admin | Total income, expenses, net balance |
| GET    | `/category-breakdown` | Yes  | Analyst, Admin | Totals grouped by category + type   |
| GET    | `/monthly-trend`      | Yes  | Analyst, Admin | Income vs expense per month (12mo)  |
| GET    | `/recent`             | Yes  | Analyst, Admin | Last 5 transactions                 |

### Users (`/api/users`)

| Method | Path          | Auth | Role  | Description            |
| ------ | ------------- | ---- | ----- | ---------------------- |
| GET    | `/`           | Yes  | Admin | List all users         |
| PATCH  | `/:id/role`   | Yes  | Admin | Change a user's role   |
| PATCH  | `/:id/status` | Yes  | Admin | Toggle active/inactive |

---

## Permission Matrix

| Action                       | Viewer | Analyst | Admin |
| ---------------------------- | :----: | :-----: | :---: |
| Register / Login             |   ✅   |   ✅    |  ✅   |
| View own profile             |   ✅   |   ✅    |  ✅   |
| View transactions            |   ✅   |   ✅    |  ✅   |
| Search & filter transactions |   ✅   |   ✅    |  ✅   |
| View dashboard analytics     |   ❌   |   ✅    |  ✅   |
| Create transactions          |   ❌   |   ❌    |  ✅   |
| Update transactions          |   ❌   |   ❌    |  ✅   |
| Delete transactions          |   ❌   |   ❌    |  ✅   |
| List all users               |   ❌   |   ❌    |  ✅   |
| Change user roles            |   ❌   |   ❌    |  ✅   |
| Toggle user status           |   ❌   |   ❌    |  ✅   |

---

## Testing

### Backend

```bash
npm --prefix backend test
npm --prefix backend run test:coverage
```

- Framework: Jest + Supertest.
- Tests live in `backend/tests/` and mirror the source tree.
- Mongoose models, Redis, JWT, and bcrypt are mocked, so no live MongoDB or
  Redis is required.
- The Express app is exported from `backend/index.js` and imported directly by
  `backend/tests/app.test.js`.

### Frontend

```bash
npm --prefix frontend test
npm --prefix frontend run test:coverage
```

- Framework: Vitest + Testing Library + jsdom.
- Tests are colocated with source as `*.test.jsx` / `*.test.js`.
- The `API` module is mocked at the boundary; no real HTTP calls are made.
- Coverage output is written to `frontend/coverage/` (ignored by git).

Current suite size: **145 backend tests** across 21 suites and **45 frontend
tests** across 10 files.

---

## CI

Workflow: [`.github/workflows/ci.yml`](.github/workflows/ci.yml). It runs on
every push, pull request, and manual dispatch.

| Job          | What it does                                                              |
| ------------ | ------------------------------------------------------------------------- |
| **Backend**  | `npm ci` → lint → tests with coverage → upload coverage artifact          |
| **Frontend** | `npm ci` → lint → tests with coverage → production build → upload artifact |
| **Docs**     | `npm ci` → production build                                               |
| **Vercel**   | Validates the container `vercel.json` and `Dockerfile.vercel`             |
| **Docker**   | Validates both Compose files, builds production images, and builds the Vercel image |

Reproduce CI locally before pushing:

```bash
npm run lint
npm test
npm run test:coverage
npm --prefix frontend run build
docker compose config --quiet
docker compose build
docker build -f Dockerfile.vercel -t fintrack-vercel .
```

---

## Deployment

### Vercel (single container)

The whole app deploys as **one Vercel project** using Vercel's Container runtime.
`Dockerfile.vercel` builds the dashboard, docs, and API into a single image, and
`vercel.json` tells Vercel to use the container preset.

| Route      | Served by                                   |
| ---------- | ------------------------------------------- |
| `/`        | Dashboard SPA (`frontend/dist`)             |
| `/docs`    | Documentation site (`docs/dist`, base `/docs/`) |
| `/api/*`   | Express API                                 |
| `/health`  | Container health probe                      |

MongoDB and Redis are **not** inside the image. Use managed services:

| Variable     | Required | Notes                                                          |
| ------------ | -------- | -------------------------------------------------------------- |
| `MONGO_URL`  | Yes      | MongoDB Atlas connection string. Allow Vercel IPs in Atlas.    |
| `JWT_SECRET` | Yes      | Long random secret. Do not reuse the local development value.  |
| `REDIS_URL`  | No       | Upstash or another Redis URL. Caching is disabled without it.  |

`NODE_ENV` is set to `production` in the image. Vercel routes container traffic
to port `80` by default, and the image sets `PORT=80` to match. Set `PORT` in the
project settings only if you need a different port; the Express server reads it.

#### Deploy with the Vercel CLI

```bash
# From the repository root
npx vercel login
npx vercel --prod
```

When prompted, keep the project root as `.` (the repository root). The first
deployment creates the project; subsequent deployments reuse it. Set the
environment variables in the Vercel dashboard (Project → Settings → Environment
Variables) or with `npx vercel env add`.

#### Deploy with the Vercel dashboard

1. Import the repository as a new Vercel project.
2. Leave the **Root Directory** empty (repository root).
3. Vercel detects `Dockerfile.vercel` and uses the Container runtime. If it
   detects a different framework, set the framework to **Container** or keep the
   `"framework": "container"` value in `vercel.json`.
4. Add `MONGO_URL`, `JWT_SECRET`, and optionally `REDIS_URL`.
5. Deploy.

#### Seed the production database

The seed script deletes existing users and transactions before inserting demo
data. Run it locally against Atlas only when you want a fresh demo database:

```bash
MONGO_URL="mongodb+srv://..." JWT_SECRET="..." npm --prefix backend run seed
```

#### Container notes

- Vercel Functions are stateless and scale to zero after idle periods. Mongoose
  reconnects on the next cold start.
- The filesystem is ephemeral. Logs go to stdout when `VERCEL` is set; the image
  also creates a writable `backend/logs` directory as a fallback.
- Rate limiting is in-memory per container instance, so limits are best-effort
  across scale-out.
- Do not add MongoDB or Redis containers to the image; Vercel does not provide
  persistent container storage.

### Docker production

```bash
cp .env.example .env      # set JWT_SECRET
npm start                 # builds and starts the production stack
```

| Service  | URL                   | Notes                              |
| -------- | --------------------- | ---------------------------------- |
| Frontend | http://localhost:8080 | nginx serves the SPA and proxies `/api` |
| Backend  | http://localhost:3000 | Express API                        |

MongoDB and Redis stay on the internal Compose network and are not published to
the host. Data is stored in the `mongo_data` and `redis_data` volumes.

---

## Design Decisions

- **Soft delete** — `DELETE /api/transactions/:id` sets `isDeleted: true`. All
  reads filter `{ isDeleted: false }`.
- **Default role** — New users are assigned `viewer`. Only admins can promote
  users to `analyst` or `admin`.
- **Real-time deactivation** — The auth middleware re-queries the user on every
  request, so role and active-status changes take effect immediately.
- **Global records** — Financial records are shared across users. Access is
  controlled by role, not record ownership.
- **JWT expiry** — Tokens expire after 7 days. There is no refresh-token flow.
- **Rate limiting** — 100 requests per 15-minute window per IP. In containers
  this is best-effort because each instance has its own memory.
- **Input validation** — Routes use `express-validator` with a shared `validate`
  middleware that returns structured `422` errors.
- **Response envelope** — Successful responses use
  `{ success, message?, data?, pagination? }`; errors use
  `{ success: false, message }` or the validation shape.
- **Cache invalidation** — Creating, updating, or deleting a transaction
  invalidates the dashboard cache.

---

## Troubleshooting

- **Port already in use** — change `BACKEND_PORT`, `FRONTEND_DEV_PORT`, or
  `FRONTEND_PORT` in the root `.env`; do not kill unrelated host services.
- **Code changes not reloading in Docker** — make sure you started the stack with
  `npm run dev` (bind mounts + nodemon/Vite), not `npm start`.
- **Stale Docker dependencies** — `npm run clean && npm run dev` recreates the
  named `node_modules` volumes.
- **Vercel build does not use the container** — confirm the project root is the
  repository root and `vercel.json` contains `"framework": "container"`.
- **Vercel API returns `500` or `503`** — check the container logs. The usual
  causes are a missing `MONGO_URL`/`JWT_SECRET` or an Atlas IP allowlist that
  does not include Vercel.
- **`/health` returns `404` or the deployment times out** — confirm the latest
  deployment was built from `Dockerfile.vercel` and that the container listens on
  the port Vercel routes to (80 by default, or `PORT` from project settings).
- **Frontend API calls return `404` on Vercel** — the SPA and API must share the
  same container origin. If you split them again, set `VITE_API_URL` or add a
  proxy.
- **Dashboard data is not cached** — Redis is optional. Set `REDIS_URL` and make
  sure the Redis instance accepts connections from Vercel.

---

## Related Documentation

- [DOCKER.md](DOCKER.md) — Docker Compose commands, services, and volumes.
- [AGENTS.md](AGENTS.md) — architecture and conventions for coding agents.
- [docs/README.md](docs/README.md) — how to run the documentation site.
- Interactive docs: `/docs` in the deployed container (or the standalone docs
  deployment at https://fintrack-docs.vercel.app/).

---

## License

This project is provided for educational and demonstration purposes.
