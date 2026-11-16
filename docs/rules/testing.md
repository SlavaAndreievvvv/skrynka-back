# Testing (vitest)

- **Unit** — `src/**/*.spec.ts` and `test/helpers/*.spec.ts`, `npm test`, no DB. Instantiate classes directly with fakes (`vi.fn()`), no Nest testing module needed.
- **e2e** — `test/*.e2e-spec.ts`, `npm run test:e2e`, real PostgreSQL (`docker compose up -d db`).
  - Build the app with `createTestApp()` (`test/helpers/app.ts`) — same global setup as production.
  - Each file uses its own `testNamespace(tag)` emails and deletes its users in `afterAll`.
  - Rate-limit tests use a dedicated app instance (fresh throttler store). No test-only bypass flags in production code.
  - Play the browser client with `test/helpers/client-crypto.ts` (real WebCrypto), never with fake authKeys where the flow matters.
- Every item in root CLAUDE.md "Що обов'язково перевірити" must stay covered.
- Refactors: the existing e2e suite must pass unchanged before tests are rewritten.
