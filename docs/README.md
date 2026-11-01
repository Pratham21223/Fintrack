# FinTrack Documentation Site

The interactive documentation site for the FinTrack API and dashboard. It is a
standalone Vite + React app in `docs/` and is deployed separately from the
dashboard and API.

**Live site** — https://fintrack-docs.vercel.app/

**Main project README** — [../README.md](../README.md)

---

## What is in here

- Searchable documentation with endpoint references, request/response examples,
  concept guides, and architecture notes.
- Shared components such as `CodeBlock`, `EndpointCard`, `RequestBlock`,
  `TableOfContents`, and `SearchModal`.
- Pages for authentication, transactions, dashboard analytics, users, error
  handling, JWT, RBAC, data models, aggregation, project structure, and
  environment variables.

```text
docs/
├── src/
│   ├── components/     # Layout, search, code and endpoint components
│   ├── pages/          # API, concept, and architecture pages
│   ├── App.jsx         # React Router routes
│   └── main.jsx
├── vercel.json         # Vite build + SPA fallback
├── vite.config.js      # Dev server on port 5174
└── package.json
```

---

## Local development

```bash
cd docs
npm install
npm run dev        # http://localhost:5174
```

## Build and preview

```bash
cd docs
npm run build      # writes dist/
npm run preview    # serves the production build locally
```

## Linting

```bash
cd docs
npm run lint
```

> The docs site has pre-existing React hook lint violations. CI builds the docs
> site but does not run its linter; the backend and frontend lint jobs are the
> gating checks.

---

## Deployment

The docs site is deployed inside the all-in-one Vercel container:

- `Dockerfile.vercel` builds it with `VITE_BASE_PATH=/docs/`.
- Express serves `backend/public/docs` at `/docs`.
- React Router uses the matching basename, so client-side routes work under
  `/docs/...`.

The standalone Vercel docs project (`fintrack-docs`) can still be used by
building with the default base `/` and serving `dist/` with an SPA fallback. The
repository no longer commits a separate `docs/vercel.json` because the container
deployment is the default.

---

## Adding a page

1. Create the page component in `docs/src/pages/` (or a subdirectory such as
   `pages/concepts/`).
2. Add a route in `docs/src/App.jsx`.
3. Add a navigation entry in `docs/src/components/Layout.jsx`.
4. Reuse `EndpointCard`, `CodeBlock`, and `RequestBlock` so examples stay
   consistent with the rest of the site.
5. Run `npm run build` before committing.
