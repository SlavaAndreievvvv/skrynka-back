# skrynka-back

API of **Skrynka**, a zero-knowledge password manager. The server stores only an argon2id hash of a client-derived `authKey`, KDF salts and AES-GCM ciphertext — never the master password, the encryption key or plaintext.

NestJS 12 (ESM) · Drizzle ORM · PostgreSQL 16 (Docker) · vitest.

```bash
npm install
cp .env.example .env        # then put real random secrets in .env
docker compose up -d db
npm run db:migrate
npm run start:dev           # http://localhost:3000/api
npm test                    # unit
npm run test:e2e            # e2e against the Docker DB
```

CI (`.github/workflows/ci.yml`): audit, lint, types, build, unit and e2e against a PostgreSQL service container, with throwaway secrets generated per run. Dependabot updates npm packages and the SHA-pinned actions weekly.

## Production (Vercel + Neon, free tiers)

The API runs as one Vercel Function (`fra1`) next to a Neon Postgres database (Frankfurt). The SPA (skrynka-front) proxies `/api/*` to it, so browser and API share one origin.

| Piece | How |
|---|---|
| Build | `vercel.json` → `npm run vercel-build` (`scripts/vercel-build.mjs`): `drizzle-kit migrate` (production only, over `DATABASE_URL_UNPOOLED`) → `nest build` → `public/robots.txt` |
| Runtime | `api/index.mjs` (plain JS) creates the app once per instance from `dist/serverless.js`; every path is rewritten to it |
| Deploys | only `main` (`git.deploymentEnabled`); Framework Preset **Other** |
| Cron | `GET /api/maintenance/purge` daily at 03:00 UTC, authorised by `CRON_SECRET` |

**Environment variables (Production only):**

| Name | Value |
|---|---|
| `DATABASE_URL` | Neon pooled connection string (host with `-pooler`) |
| `DATABASE_URL_UNPOOLED` | Neon direct connection string (migrations) |
| `JWT_SECRET`, `PRELOGIN_SECRET`, `CRON_SECRET` | three different random strings: `node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"` |
| `WEB_ORIGIN` | the SPA's URL, e.g. `https://skrynka-front.vercel.app` |
| `COOKIE_SECURE` | `true` |
| `THROTTLE_STORE` | `postgres` (instances do not share memory) |
| `TRUST_PROXY` | `true` (Vercel overwrites `X-Forwarded-For` with the client IP) |
| `NODE_OPTIONS` | `--experimental-require-module` (the Vercel runtime disables `require(esm)`; `@nestjs/throttler` needs it) |

**Why it looks like this** — each item was a failed deploy first:

- Vercel's NestJS preset compiles `src/main.ts` itself with other TypeScript settings and failed on `helmet`'s types → no preset, our own build, a plain-JS function.
- Vercel rejects an empty static output, and without a `public/` it would serve the repository root → the build writes `public/robots.txt`.
- An `ignoreCommand` cancelled production builds too → `git.deploymentEnabled` instead.
- Responses go through the SPA's rewrite, where Vercel honours cache headers → every response is `Cache-Control: no-store`.

**Checking production:** `https://<api>/api/entries` → `401`; runtime errors in the project's **Logs**, status codes in **Request Logs**; the cron can be run by hand from the deployment's *Cron Jobs*. `SKRYNKA_API_URL=https://<spa>/api npm run test:integration` in skrynka-front runs the whole flow against production — it leaves `it-…@example.test` users: `delete from users where email like 'it-%@example.test';` in the Neon SQL Editor.

Rules for contributors (and coding agents): [`CLAUDE.md`](CLAUDE.md) → `docs/rules/`.
