# Architecture (NestJS 12, ESM)

```
src/
├─ main.ts · app.module.ts · app.setup.ts   (app.setup = global HTTP setup, shared with e2e)
├─ app.constants.ts                          API_PREFIX, GLOBAL_THROTTLE
├─ common/{time.ts, validation/}             base64Pattern(bytes), @IsBase64Bytes, @IsBase64Data, @IsNormalizedEmail
├─ config/env.validation.ts                  fail-fast env parsing, typed `Env`
├─ db/{db.module.ts, schema.ts}              pg Pool + Drizzle, provider `DB` (global)
├─ users/                                    UsersRepository
├─ auth/                                     controller · service · constants · types · dto/ · guards/ · decorators/ · tokens/
└─ entries/                                  controller · service · dto/
```

- **Controllers are thin**: validate (DTO), call one service method, shape the HTTP response (status code, cookie). No business logic.
- **Services hold use cases**; each method reads as a short sequence of named steps.
- **Repositories hold SQL** when a service would otherwise mix queries with rules (users, refresh tokens). A service that is only CRUD + "not found → 404" (`EntriesService`) is the data layer itself — do not add a pass-through repository.
- Pure logic goes to plain functions (`fakeKdfSalt`, `hashRefreshToken`, `base64Pattern`) so it is unit-testable without Nest.
- Modules import what they use explicitly; only infrastructure (`ConfigModule`, `DbModule`) is global.
- Constants live in `*.constants.ts` / `common/time.ts`. Byte sizes, limits, routes, cookie names — never inline magic values.
- One DTO class per file in `dto/`; response shapes are explicit types (`*.responses.ts`, `EntryResponse`).
- Do not add packages beyond those in the root CLAUDE.md. `AGENTS.md` is the Nest template's file — ignore its suggestions (Observe telemetry, `@nestjs/drizzle`, …).
