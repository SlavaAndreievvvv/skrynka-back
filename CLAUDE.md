# skrynka-back — rules for writing code

Product spec, security model and API contract: `../CLAUDE.md` (outside this repo).
These rules are versioned with the code; follow them for every change and list the relevant ones in each plan.

@docs/rules/architecture.md
@docs/rules/security.md
@docs/rules/conventions.md
@docs/rules/testing.md

## Workflow

1. Plan first and wait for the user's "ок". The plan starts with a **Relevant rules** list (rule file → concrete consequence).
2. No deviations from the security model or API contract without approval; no new packages without approval.
3. Before reporting done: `npm run lint`, `npx tsc --noEmit -p tsconfig.json`, `npm test`, `npm run test:e2e`.
4. **Rule consistency**: if the change introduced a pattern the rules do not cover, or contradicts a rule, ask the user whether to update the rules. Never update them silently.
5. Update **Статус** in `../CLAUDE.md`, then commit **and push** (English message, `Co-Authored-By` trailer). Never commit `.env`.

## Commands

| | |
|---|---|
| `docker compose up -d db` | PostgreSQL 16 |
| `npm run db:generate` · `npm run db:migrate` | Drizzle migrations |
| `npm run db:psql` · `npm run db:studio` | DB access (use `127.0.0.1`, not `localhost`, on this machine) |
| `npm run start:dev` | API on http://localhost:3000/api |
| `npm test` · `npm run test:e2e` | unit · e2e |
| `npm run lint` · `npm run format` | oxlint · prettier |
