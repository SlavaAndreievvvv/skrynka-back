import { Inject, Injectable } from '@nestjs/common';
import { lt, sql } from 'drizzle-orm';
import { DB, type Database } from '../db/db.module.js';
import { rateLimits } from '../db/schema.js';

export interface RateLimitWindow {
  hits: number;
  secondsLeft: number;
}

function isRateLimitWindow(candidate: unknown): candidate is RateLimitWindow {
  return (
    typeof candidate === 'object' &&
    candidate !== null &&
    'hits' in candidate &&
    typeof candidate.hits === 'number' &&
    'secondsLeft' in candidate &&
    typeof candidate.secondsLeft === 'number'
  );
}

@Injectable()
export class RateLimitsRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  /**
   * Counts one hit in a fixed window, atomically (one upsert, so concurrent
   * instances never lose a hit). The database clock decides when a window ends.
   */
  async hit(key: string, windowMs: number): Promise<RateLimitWindow> {
    const { rows } = await this.db.execute(sql`
      insert into rate_limits as stored (key, hits, expires_at)
      values (${key}, 1, now() + ${windowMs} * interval '1 millisecond')
      on conflict (key) do update set
        hits = case when stored.expires_at <= now() then 1 else stored.hits + 1 end,
        expires_at = case when stored.expires_at <= now() then excluded.expires_at else stored.expires_at end
      returning hits, ceil(extract(epoch from (expires_at - now())))::int as "secondsLeft"
    `);
    const [window] = rows;
    if (!isRateLimitWindow(window)) {
      throw new Error('Rate limit upsert returned an unexpected row');
    }
    return window;
  }

  async deleteExpired(now: Date): Promise<void> {
    await this.db.delete(rateLimits).where(lt(rateLimits.expiresAt, now));
  }
}
