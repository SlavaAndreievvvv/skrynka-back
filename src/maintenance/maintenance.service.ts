import { Injectable } from '@nestjs/common';
import { TokenService } from '../auth/tokens/token.service.js';
import { PostgresThrottlerStorage } from '../rate-limits/storage/postgres-throttler-storage.js';

@Injectable()
export class MaintenanceService {
  constructor(
    private readonly tokens: TokenService,
    private readonly rateLimits: PostgresThrottlerStorage,
  ) {}

  /** Daily cleanup: expired refresh tokens of every user and finished rate-limit windows. */
  async purgeExpired(): Promise<void> {
    await this.tokens.purgeAllExpired();
    await this.rateLimits.purgeExpired();
  }
}
