# Security invariants

Never change these without an explicit request. If a task seems to need it — stop and ask.

- The server sees only `authKey`, salts, iteration counts and ciphertext. It never receives the master password, `encKey` or plaintext entries — do not add endpoints or fields that would carry them.
- **Every query on `entries` is scoped by `userId` from the access token.** Someone else's entry is indistinguishable from a missing one → 404.
- `:id` params go through `ParseUUIDPipe`. Bodies through the global `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`) with exact base64 sizes.
- `authKey` is stored only as `argon2id`. Unknown emails still run `argon2.verify` on a dummy hash (uniform timing); `/auth/prelogin` returns a deterministic fake salt (HMAC) for them.
- Refresh tokens: 32 random bytes, only `sha256` stored, single use (`DELETE … RETURNING`), httpOnly `SameSite=Strict` cookie scoped to `/api/auth`.
- JWT: HS256 pinned on sign **and** verify.
- Randomness only from `node:crypto`. Secrets only from env (validated in `env.validation.ts`, never echoed in errors).
- **Never log** secrets, tokens, hashes, request bodies or ciphertext. Error responses carry no internals.
- Rate limits: global 120/min; `/auth/*` 10/min; `/auth/refresh` 30/min (per endpoint, per IP).
- Changes to the client-crypto test helper must keep the shared vector (`test/fixtures/crypto-vector-v1.ts`, identical in skrynka-front) passing.
