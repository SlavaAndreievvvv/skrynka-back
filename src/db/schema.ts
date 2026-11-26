import {
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  // Normalized: trim + lowercase.
  email: text('email').notNull().unique(),
  // argon2id(authKey). The master password never reaches the server.
  authHash: text('auth_hash').notNull(),
  // base64, 16 bytes.
  kdfSalt: text('kdf_salt').notNull(),
  kdfIterations: integer('kdf_iterations').notNull(),
  // Bumped on every master-password change; access tokens carry it, so tokens
  // issued before the change (other tabs/devices, still holding the old key) stop working.
  credentialsVersion: integer('credentials_version').notNull().default(1),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const entries = pgTable(
  'entries',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    // base64, 12 bytes.
    iv: text('iv').notNull(),
    // base64 AES-256-GCM ciphertext of { name, label, value, note? }.
    ciphertext: text('ciphertext').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index('entries_user_id_idx').on(t.userId)],
);

export const refreshTokens = pgTable(
  'refresh_tokens',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    // sha256(token) hex; the token itself is never stored.
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index('refresh_tokens_user_id_idx').on(t.userId)],
);

// Rate-limit counters shared by every serverless instance (THROTTLE_STORE=postgres).
export const rateLimits = pgTable(
  'rate_limits',
  {
    // Hashed by @nestjs/throttler from route + client IP + throttler name; no raw IP is stored.
    key: text('key').primaryKey(),
    hits: integer('hits').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (t) => [index('rate_limits_expires_at_idx').on(t.expiresAt)],
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Entry = typeof entries.$inferSelect;
