# FinTrack Dashboard

The React single-page application for FinTrack. It provides JWT login and
registration, role-aware navigation, transaction management, dashboard charts,
and admin user management.

**Live demo** — https://fintrack-live.vercel.app/

**Main project README** — [../README.md](../README.md)

---

## Stack

- React 19 + Vite 8
- React Router 7
- TailwindCSS 4
- Axios
- Recharts
- Lucide React + React Hot Toast
- Vitest + Testing Library + jsdom

---

## Scripts

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # production build in dist/
npm run preview      # preview the production build
npm run lint
npm test             # Vitest (single run)
npm run test:watch   # Vitest watch mode
npm run test:coverage
```

---

## API configuration

`src/api/axios.js` is the only HTTP client. It uses:

```js
baseURL: import.meta.env.VITE_API_URL || "/api";
```

- **Local development** — Vite proxies `/api` to `http://localhost:3000`
  (`VITE_API_PROXY_TARGET` overrides the target).
- **Docker** — the dev server proxies `/api` to `http://backend:3000`; the
  production nginx image proxies `/api` to the backend container.
- **Vercel** — `vercel.json` proxies `/api/*` to the deployed API. If the
  frontend project sets `VITE_API_URL`, Axios calls that URL directly instead.

The Axios client attaches the stored bearer token and clears the session on a
`401` response.

---

## Authentication and roles

- `src/context/AuthContext.jsx` owns `user`, `token`, `loading`, `login`,
  `register`, `logout`, and `hasRole`.
- Sessions are restored from `localStorage` and validated with
  `GET /auth/profile`.
- `ProtectedRoute` handles authentication and role checks.
- `RoleGate` hides UI that the current role cannot use.

Roles:

| Role      | Access                                              |
| --------- | --------------------------------------------------- |
| `viewer`  | View transactions                                   |
| `analyst` | Viewer access + dashboard analytics                 |
| `admin`   | Everything, including transaction writes and users  |

---

## Testing

Tests are colocated with the source as `*.test.jsx` / `*.test.js`.

- Setup: `src/test/setup.js` (jest-dom matchers, cleanup, localStorage reset).
- Config: `vitest.config.js`.
- Mock the `API` module at the boundary; never make real HTTP calls.
- Prefer `userEvent` for interactions and `findBy*` / `waitFor` for async UI.

```bash
npm test
npm run test:coverage
```

---

## Deployment

The dashboard is deployed inside the all-in-one Vercel container:

- `Dockerfile.vercel` runs `npm run build` and copies `dist/` into the backend
  image.
- Express serves the SPA at `/` with a client-side routing fallback.
- The API is on the same origin, so the default `/api` base URL works without
  CORS or rewrites.

For a standalone static deployment, build with `npm run build` and serve `dist/`
with an SPA fallback. Set `VITE_API_URL` to the API URL in that case.
