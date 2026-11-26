import { ConfigService } from '@nestjs/config';
import { AppConfigService } from './app-config.service.js';
import { type Env, validateEnv } from './env.validation.js';

const DAY_MS = 86_400_000;

function createAppConfig(rawEnv: Record<string, string>) {
  return new AppConfigService(
    new ConfigService<Env, true>(validateEnv(rawEnv)),
  );
}

describe('AppConfigService', () => {
  const appConfig = createAppConfig({
    DATABASE_URL: 'postgres://u:p@127.0.0.1:5432/db',
    WEB_ORIGIN: 'http://localhost:5173',
    JWT_SECRET: 'j'.repeat(48),
    PRELOGIN_SECRET: 'p'.repeat(48),
    PORT: '8080',
    ACCESS_TOKEN_TTL: '600',
    REFRESH_TOKEN_TTL_DAYS: '7',
    COOKIE_SECURE: 'true',
    THROTTLE_STORE: 'postgres',
    TRUST_PROXY: 'true',
    CRON_SECRET: 'c'.repeat(48),
  });

  it('exposes validated, typed values', () => {
    expect(appConfig.port).toBe(8080);
    expect(appConfig.databaseUrl).toBe('postgres://u:p@127.0.0.1:5432/db');
    expect(appConfig.webOrigin).toBe('http://localhost:5173');
    expect(appConfig.jwtSecret).toBe('j'.repeat(48));
    expect(appConfig.preloginSecret).toBe('p'.repeat(48));
    expect(appConfig.throttleStore).toBe('postgres');
    expect(appConfig.trustProxy).toBe(true);
    expect(appConfig.cronSecret).toBe('c'.repeat(48));
    expect(appConfig.accessTokenTtlSeconds).toBe(600);
    expect(appConfig.cookieSecure).toBe(true);
  });

  it('derives the refresh-token TTL in milliseconds', () => {
    expect(appConfig.refreshTokenTtlMs).toBe(7 * DAY_MS);
  });
});
