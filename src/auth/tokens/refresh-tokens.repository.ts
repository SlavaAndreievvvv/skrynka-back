import { Inject, Injectable } from '@nestjs/common';
import { and, eq, lt } from 'drizzle-orm';
import { DB, type Database } from '../../db/db.module.js';
import { refreshTokens } from '../../db/schema.js';

export interface StoredRefreshToken {
  userId: string;
  tokenHash: string;
  expiresAt: Date;
}

@Injectable()
export class RefreshTokensRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  async create(token: StoredRefreshToken): Promise<void> {
    await this.db.insert(refreshTokens).values(token);
  }

  /** Atomically deletes the token and returns what it was (single use); `null` if unknown. */
  async consume(
    tokenHash: string,
  ): Promise<Pick<StoredRefreshToken, 'userId' | 'expiresAt'> | null> {
    const [consumedToken] = await this.db
      .delete(refreshTokens)
      .where(eq(refreshTokens.tokenHash, tokenHash))
      .returning({
        userId: refreshTokens.userId,
        expiresAt: refreshTokens.expiresAt,
      });
    return consumedToken ?? null;
  }

  async deleteByHash(tokenHash: string): Promise<void> {
    await this.db
      .delete(refreshTokens)
      .where(eq(refreshTokens.tokenHash, tokenHash));
  }

  async deleteExpired(userId: string, now: Date): Promise<void> {
    await this.db
      .delete(refreshTokens)
      .where(
        and(eq(refreshTokens.userId, userId), lt(refreshTokens.expiresAt, now)),
      );
  }

  async deleteAllExpired(now: Date): Promise<void> {
    await this.db.delete(refreshTokens).where(lt(refreshTokens.expiresAt, now));
  }
}
