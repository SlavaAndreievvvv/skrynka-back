import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DAY_MS } from '../common/time.js';
import type { Env, ThrottleStore } from './env.validation.js';

/**
 * The only way to read configuration. Values are validated at startup by
 * `validateEnv`; derived values (e.g. TTL in ms) are computed here, once.
 * Never inject `ConfigService` directly.
 */
@Injectable()
export class AppConfigService {
  constructor(private readonly config: ConfigService<Env, true>) {}

  get port(): number {
    return this.config.get('PORT', { infer: true });
  }

  get databaseUrl(): string {
    return this.config.get('DATABASE_URL', { infer: true });
  }

  get webOrigin(): string {
    return this.config.get('WEB_ORIGIN', { infer: true });
  }

  get jwtSecret(): string {
    return this.config.get('JWT_SECRET', { infer: true });
  }

  get preloginSecret(): string {
    return this.config.get('PRELOGIN_SECRET', { infer: true });
  }

  get accessTokenTtlSeconds(): number {
    return this.config.get('ACCESS_TOKEN_TTL', { infer: true });
  }

  get refreshTokenTtlMs(): number {
    return this.config.get('REFRESH_TOKEN_TTL_DAYS', { infer: true }) * DAY_MS;
  }

  get cookieSecure(): boolean {
    return this.config.get('COOKIE_SECURE', { infer: true });
  }

  /** `postgres` on serverless hosting: in-memory counters are per instance there. */
  get throttleStore(): ThrottleStore {
    return this.config.get('THROTTLE_STORE', { infer: true });
  }

  /** Behind a proxy that overwrites X-Forwarded-For (Vercel): the client IP comes from it. */
  get trustProxy(): boolean {
    return this.config.get('TRUST_PROXY', { infer: true });
  }

  /** `null` disables the maintenance endpoint. */
  get cronSecret(): string | null {
    return this.config.get('CRON_SECRET', { infer: true });
  }
}
