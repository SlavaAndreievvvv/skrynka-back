import { Module } from '@nestjs/common';
import { RateLimitsRepository } from './rate-limits.repository.js';
import { PostgresThrottlerStorage } from './storage/postgres-throttler-storage.js';

@Module({
  providers: [RateLimitsRepository, PostgresThrottlerStorage],
  exports: [PostgresThrottlerStorage],
})
export class RateLimitsModule {}
