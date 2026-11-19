import { Inject, Injectable } from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import { DB, type Database } from '../../db/db.module.js';
import { entries, refreshTokens, type User, users } from '../../db/schema.js';
import type { ReencryptedEntry } from '../auth.types.js';
import { hasSameEntrySet } from './entry-set.js';

export interface CredentialsReplacement {
  userId: string;
  /** The version the current authKey was verified against (optimistic lock). */
  expectedVersion: number;
  authHash: string;
  kdfSalt: string;
  kdfIterations: number;
  entries: ReencryptedEntry[];
}

/**
 * The one use case that must be atomic across tables: new credentials, every
 * entry re-encrypted and every session ended — all or nothing. A half-applied
 * change would leave entries encrypted with a key nobody can derive anymore,
 * and a surviving refresh token would hand a fresh access token to a tab that
 * still holds the old key.
 */
@Injectable()
export class PasswordChangeRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  /** The updated user, or `null` if the vault or the credentials changed meanwhile. */
  replaceCredentials(
    replacement: CredentialsReplacement,
  ): Promise<User | null> {
    return this.db.transaction(async (tx) => {
      const [lockedUser] = await tx
        .select({ credentialsVersion: users.credentialsVersion })
        .from(users)
        .where(eq(users.id, replacement.userId))
        .for('update');
      const isSameVersion =
        lockedUser !== undefined &&
        lockedUser.credentialsVersion === replacement.expectedVersion;
      if (!isSameVersion) return null;

      const storedEntries = await tx
        .select({ id: entries.id })
        .from(entries)
        .where(eq(entries.userId, replacement.userId))
        .for('update');
      const storedIds = storedEntries.map((storedEntry) => storedEntry.id);
      if (!hasSameEntrySet(storedIds, replacement.entries)) return null;

      for (const entry of replacement.entries) {
        await tx
          .update(entries)
          .set({
            iv: entry.iv,
            ciphertext: entry.ciphertext,
            updatedAt: sql`now()`,
          })
          .where(
            and(
              eq(entries.id, entry.id),
              eq(entries.userId, replacement.userId),
            ),
          );
      }

      const [updatedUser] = await tx
        .update(users)
        .set({
          authHash: replacement.authHash,
          kdfSalt: replacement.kdfSalt,
          kdfIterations: replacement.kdfIterations,
          credentialsVersion: sql`${users.credentialsVersion} + 1`,
        })
        .where(eq(users.id, replacement.userId))
        .returning();

      await tx
        .delete(refreshTokens)
        .where(eq(refreshTokens.userId, replacement.userId));
      return updatedUser;
    });
  }
}
