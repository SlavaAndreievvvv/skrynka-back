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

Rules for contributors (and coding agents): [`CLAUDE.md`](CLAUDE.md) → `docs/rules/`.
