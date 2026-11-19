# Security invariants

Never change these without an explicit request. If a task seems to need it — stop and ask.

- The server sees only `authKey`, salts, iteration counts and ciphertext. It never receives the master password, `encKey` or plaintext entries — do not add endpoints or fields that would carry them.
- **Secure by default**: `JwtAuthGuard` is a global `APP_GUARD`; every route requires a valid access token. Opt out only with `@Public()` (today: `AuthController`). Never use per-route `@UseGuards(JwtAuthGuard)`.
- **Every query on `entries` is scoped by `userId` from the access token** (in `EntriesRepository`). Someone else's entry is indistinguishable from a missing one → 404.
- `:id` params go through `ParseUUIDPipe`. Bodies through the global `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`) with exact base64 sizes.
- `authKey` is stored only as `argon2id`. Unknown emails still run `argon2.verify` on a dummy hash (uniform timing); `/auth/prelogin` returns a deterministic fake salt (HMAC) for them.
- Refresh tokens: 32 random bytes, only `sha256` stored, single use (`DELETE … RETURNING`), httpOnly `SameSite=Strict` cookie scoped to `/api/auth`.
- JWT: HS256 pinned on sign **and** verify. Access tokens carry `ver` = `users.credentials_version`; `JwtAuthGuard` rejects a token whose `ver` is behind (issued before a master-password change).
- Master-password change: fresh proof of the current password (`currentAuthKey`, wrong → 403), exactly all of the user's entries (else 409), everything swapped and every refresh token deleted in **one transaction** — a partial change would leave entries encrypted with a key nobody can derive. The 20 MB body limit applies to that route only.
- Large bodies only where needed (`LARGE_BODY_ROUTES` in `app.setup.ts`): `/account/password` 20 MB, `/entries/import` 4 MB (batches of ≤ 500 entries, one INSERT). Every other route keeps the default 100 KB.
- Randomness only from `node:crypto`. Secrets only from env (validated in `env.validation.ts`, read via `AppConfigService`, never echoed in errors).

## Logging

- **Never log** secrets, tokens, hashes, request bodies, ciphertext, emails — nor **error messages**: a Drizzle query error embeds every SQL parameter in its message; body-parser errors quote the request body.
- Unknown errors are logged only via the global `AllExceptionsFilter` → `describeErrorSafely` (error class, pg `code`/`constraint`/`table`, stack frames). Do not add `Logger.error(error)` / `console.*` elsewhere.
- Cross-cutting code (filters, guards, interceptors) must never throw: wrap in `try/catch`, send a fallback response, read third-party objects defensively.

## Rate limits

Global 120/min; `/auth/*` 10/min; `/auth/refresh` 30/min (per endpoint, per IP). Throttler runs before the JWT guard.

## Shared vector

Changes to the client-crypto test helper must keep `test/fixtures/crypto-vector-v1.ts` (identical in skrynka-front) passing.
