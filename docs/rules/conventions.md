# Code conventions

- ESM: relative imports end in **`.js`**; no `__dirname` (use `import.meta.dirname`).
- Prettier (single quotes, trailing commas) — run `npm run format`; `npm run lint` (oxlint) must be clean.
- Naming: concrete verb + domain noun (`findByEmail`, `createIfEmailFree`, `issue`, `redeem`, `revoke`, `purgeExpired`); domain variable names, not `data` / `result`. Module-level constants `UPPER_SNAKE_CASE`; files `kebab-case`.
- Early return instead of `else` after a branch that exits.
- Throw Nest HTTP exceptions (`UnauthorizedException`, `ConflictException`, `NotFoundException`) at the boundary where the meaning is known; never leak internal error messages.
- Comments explain *why* (security reason, race, contract), not *what*.
- No `any`; narrow `unknown` with type guards.
