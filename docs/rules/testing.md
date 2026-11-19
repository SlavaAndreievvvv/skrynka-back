# Testing (vitest)

- **Unit** — `src/**/*.spec.ts` and `test/helpers/*.spec.ts`, `npm test`, no DB. Instantiate classes directly with fakes (`vi.fn()`, partial `AppConfigService` objects); no Nest testing module needed.
- **e2e** — `test/*.e2e-spec.ts`, `npm run test:e2e`, real PostgreSQL (`docker compose up -d db`).
  - Build the app with `createTestApp()` (`test/helpers/app.ts`) — same global setup, guards and filter as production.
  - Each file uses its own `testNamespace(tag)` emails and deletes its users in `afterAll`.
  - Rate-limit tests use a dedicated app instance (fresh throttler store). No test-only bypass flags in production code.
  - Play the browser client with `test/helpers/client-crypto.ts` (real WebCrypto), never with fake authKeys where the flow matters.
  - `access.e2e-spec.ts` pins "secure by default": every non-`/auth` route → 401 without a token. Extend it when adding routes (today incl. `/entries/import` and `/account/password`).
- **CI** (`.github/workflows/ci.yml`) runs lint, types, build, unit and e2e against a PostgreSQL service container with secrets generated per run — e2e must not depend on a local `.env`.
- Every item in root CLAUDE.md "Що обов'язково перевірити" must stay covered.
- For security invariants (no secrets in logs, owner scoping, token rotation) check that the test catches a deliberately broken implementation (mutation check).
- Refactors: the existing e2e suite must pass unchanged before tests are rewritten.
- Test DSL helpers may be short nouns (`http(app)`, `bearer(token)`, `setup()`).
