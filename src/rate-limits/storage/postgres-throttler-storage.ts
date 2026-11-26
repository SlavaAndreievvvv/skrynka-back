import { Injectable } from '@nestjs/common';
import type { ThrottlerStorage } from '@nestjs/throttler';
import { RateLimitsRepository } from '../rate-limits.repository.js';

/**
 * Counters in PostgreSQL, shared by every serverless instance. A fixed window
 * per key; `blockDuration` is not used: every throttler here keeps the default
 * (= ttl), so a blocked client simply waits for the window to end.
 */
type ThrottlerStorageRecord = Awaited<
  ReturnType<ThrottlerStorage['increment']>
>;

@Injectable()
export class PostgresThrottlerStorage implements ThrottlerStorage {
  constructor(private readonly rateLimits: RateLimitsRepository) {}

  async increment(
    key: string,
    ttl: number,
    limit: number,
  ): Promise<ThrottlerStorageRecord> {
    const { hits, secondsLeft } = await this.rateLimits.hit(key, ttl);
    const isBlocked = hits > limit;
    return {
      totalHits: hits,
      timeToExpire: secondsLeft,
      isBlocked,
      timeToBlockExpire: isBlocked ? secondsLeft : 0,
    };
  }

  async purgeExpired(): Promise<void> {
    await this.rateLimits.deleteExpired(new Date());
  }
}
