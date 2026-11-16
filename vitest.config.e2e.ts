import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    // Real PBKDF2 (600k) + argon2id + PostgreSQL: allow slower steps.
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
