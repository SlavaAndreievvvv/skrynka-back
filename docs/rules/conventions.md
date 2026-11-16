# Code conventions

oxlint enforces part of this (`npm run lint`): no `any`, no floating promises, no `!`, `===`, no `else` after `return`, no nested ternaries, no `void`, no `console`, ≤ 4 parameters (constructors included), imports first. Prettier: `npm run format`.

> Do **not** convert constructor-parameter imports to `import type`: Nest resolves DI from runtime metadata, a type-only import breaks injection.

## Language level

- ESM: relative imports end in **`.js`**; no `__dirname` (use `import.meta.dirname`).
- No `any`; narrow `unknown` with type guards (`'field' in value && typeof value.field === 'string'`). No `as unknown as` in production code.
- **No non-null assertion `!`.** **`?.` only inside boundary helpers** that read untrusted input (cookies, headers, JWT claims) — orchestration code works with narrowed values. `??` is fine anywhere.

## Naming

- Functions: concrete verb + domain noun — `findByEmail`, `createIfEmailFree`, `buildFakeKdfSalt`, `buildBase64Pattern`, `issue`, `redeem`, `revoke`, `purgeExpired`, `matchOwnedEntry`.
- Variables / params / destructured fields: domain nouns — `user`, `consumedToken`, `deletedEntry`, never `row`, `data`, `result`, `value`, `item`, `record` when a domain noun exists. Allowed: loop indices, `error` in `catch`, `id`, `dto`, `req`, `res`.
- Booleans `is/has/should/can…` (`isAuthKeyValid`, `isDeleted`).
- Module-level configuration values `UPPER_SNAKE_CASE` (`ARGON2_OPTIONS`, `ENTRY_VIEW_COLUMNS`, `REFRESH_TOKEN_PATTERN`); files `kebab-case`.

## Structure

- Early return; guard clauses first, happy path last.
- One function does one thing; helpers used by one class are `private` methods.
- More than 4 related parameters → one object parameter.
- No conditional spreads inside object literals; no nested ternaries; extract complex conditions into named booleans.
- No magic numbers/strings — named constants at the top of the file.
- Async: `try/catch`, not `.catch(() => fallback)` chains. Never swallow silently: rethrow, convert to a domain/HTTP exception, or return an explicit fallback with a comment saying why.
- Throw Nest HTTP exceptions (`UnauthorizedException`, `ConflictException`, `NotFoundException`) where the meaning is known; never hand-craft error responses.
- Comments explain *why* (security reason, race, contract), not *what*. No commented-out code, no `TODO` without an owner. YAGNI.
