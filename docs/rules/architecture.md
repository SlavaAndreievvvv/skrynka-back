# Architecture (NestJS 12, ESM)

```
api/index.mjs                                Vercel Function: plain JS over dist/serverless.js (one app per instance)
scripts/vercel-build.mjs                     Vercel build: migrations (production only) → nest build → public/robots.txt
vercel.json                                  no framework preset · rewrite /(.*) → /api · fra1 · main only · cron
src/
├─ main.ts · serverless.ts                   entries: main.ts listens (local, CI); serverless.ts returns the request
│                                            listener for Vercel (no listen(), logs only error/warn)
├─ app.module.ts · app.setup.ts             app.module = imports + global APP_GUARD/APP_FILTER only;
│                                            app.setup = global HTTP setup, shared by both entries and e2e
├─ app.constants.ts                          API_PREFIX, GLOBAL_THROTTLE
├─ config/                                   AppConfigModule (@Global) · AppConfigService · env.validation
├─ db/                                       DbModule (@Global, provider `DB`) · schema.ts
├─ common/
│  ├─ auth/                                  AuthUser type · @CurrentUser() · @Public()
│  ├─ filters/                               AllExceptionsFilter · describeErrorSafely
│  ├─ validation/                            buildBase64Pattern · @IsBase64Bytes · @IsBase64Data · @IsNormalizedEmail
│  ├─ dto/                                   EntryPayloadDto (shared by entries and the password change)
│  └─ time.ts
├─ users/                                    UsersRepository (+ module)
├─ auth/                                     module · controller · service · constants · types
│  ├─ credentials/                           AuthKeyHasher · buildFakeKdfSalt
│  ├─ tokens/                                TokenService · RefreshTokensRepository · RefreshCookie
│  ├─ password-change/                       controller (POST /account/password) · service · repository (one transaction) · hasSameEntrySet
│  ├─ guards/                                JwtAuthGuard (registered globally in AppModule)
│  └─ dto/
├─ entries/                                  module · controller · service · repository · types · dto/
├─ rate-limits/                              RateLimitsRepository (one upsert per hit) · storage/PostgresThrottlerStorage (THROTTLE_STORE=postgres)
└─ maintenance/                              GET /maintenance/purge for Vercel Cron · guards/CronSecretGuard · service (refresh tokens + rate-limit windows)
```

## Layers

| Layer | Does | Never |
|---|---|---|
| **Controller** | validates (DTO), calls one service method, shapes the HTTP response (status, cookie) | business logic, existence checks, conditional throws |
| **Service** | use cases: a short sequence of named steps; throws Nest HTTP exceptions where the meaning is known | touches Drizzle; accepts DTO classes (takes plain interfaces from `<module>.types.ts`) |
| **Repository** | every DB query, via the injected `DB` | business rules |

- **All database access goes through a repository.** Services never import `DB`, `drizzle-orm` or `Database`.
- `find*` may return `null`; `get*` guarantees a result or throws. Repositories return `null` (never `undefined`) for "not found"; mutation methods return `null` / `false` when nothing matched.
- Pure logic lives in plain functions (`buildFakeKdfSalt`, `hashRefreshToken`, `buildBase64Pattern`, `describeErrorSafely`) so it is unit-testable without Nest.
- **Configuration only through `AppConfigService`** (typed getters, derived values like `refreshTokenTtlMs`). Never inject `ConfigService` directly. New variable: `.env.example` → `validateEnv` → getter.
- **Folder rule**: a module root holds only `*.module`, `*.controller`, `*.service`, `*.repository` and module-wide `*.constants` / `*.types`. Everything else goes into a folder named after its responsibility (`credentials/`, `tokens/`, `guards/`, `dto/`).
- One DTO class per file in `dto/`; request and response types are separate (`*.responses.ts`, `EntryResponse`).

## Module dependency direction

```
auth (orchestrator) → users (infrastructure) → common, config, db
entries (domain)    →                          common, config, db
maintenance (orchestrator) → auth (TokenService), rate-limits (PostgresThrottlerStorage)
rate-limits (infrastructure) →                 db
```

- No cycles, no `forwardRef`. Domain modules do not import each other or the orchestrator — shared request-level pieces (`AuthUser`, `@CurrentUser()`, `@Public()`) live in `common/auth`.
- Never import another module's repository from a service; go through the owning module's service.
- Only infrastructure is `@Global()` (`AppConfigModule`, `DbModule`).

## New module checklist

1. Schema in `src/db/schema.ts` → `npm run db:generate` → `npm run db:migrate`.
2. `<module>.repository.ts` (inject `DB`, scope every query by owner where applicable).
3. `<module>.types.ts` — plain service inputs / views.
4. `<module>.service.ts` → `<module>.controller.ts` (+ `dto/`) → `<module>.module.ts` → import in `app.module.ts`.
5. Routes are protected by default; add `@Public()` only deliberately. Stricter `@Throttle` for sensitive endpoints.
6. Unit tests for services/pure logic, e2e for the HTTP contract and access control.

## Not used (deliberately)

No `TransactionHost`: a use case that must be atomic across tables gets **one repository method** running `db.transaction` (today only `PasswordChangeRepository.replaceCredentials`, which writes users, entries and refresh_tokens); it may touch other modules' tables, but services still never import other modules' repositories. No no response envelope `{ data, meta, success }`, no error codes in responses (status is unambiguous per endpoint), no `@/` path aliases. `AGENTS.md`-style suggestions from the Nest template (Observe telemetry, extra packages) do not apply.

## Hosting (Vercel)

- **Vercel never compiles `src/`.** Its NestJS preset type-checks `src/main.ts` with its own settings (it broke on `helmet`'s CJS types), so the project has no preset: `nest build` compiles with our `tsconfig`, `api/index.mjs` imports `dist/serverless.js`.
- Code must work **without `require(esm)` by default**: the Vercel runtime turns it off, and `@nestjs/throttler` 6 (CJS) requires ESM-only `@nestjs/common` 12 — production sets `NODE_OPTIONS=--experimental-require-module`. A new CJS dependency of an ESM-only package needs the same check.
- Anything an instance keeps in memory is per instance: shared state goes to PostgreSQL (`THROTTLE_STORE=postgres`). Request bodies are capped at 4.5 MB by the platform.
- Nothing from the repository root may become static: the build writes `public/` with only `robots.txt`; every path is rewritten to the function.

## New pattern? Ask about the rules

If a change introduces a folder, file kind or convention these rules do not cover — or contradicts one — ask the user whether to update the rules. Never change rules silently.
