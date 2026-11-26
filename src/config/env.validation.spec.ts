import { validateEnv } from './env.validation.js';

const JWT = 'j'.repeat(48);
const PRELOGIN = 'p'.repeat(48);

const base = () => ({
  DATABASE_URL: 'postgres://u:p@127.0.0.1:5432/db',
  WEB_ORIGIN: 'http://localhost:5173',
  JWT_SECRET: JWT,
  PRELOGIN_SECRET: PRELOGIN,
});

describe('validateEnv', () => {
  it('applies defaults for optional values', () => {
    expect(validateEnv(base())).toEqual({
      ...base(),
      PORT: 3000,
      ACCESS_TOKEN_TTL: 900,
      REFRESH_TOKEN_TTL_DAYS: 30,
      COOKIE_SECURE: false,
      THROTTLE_STORE: 'memory',
      TRUST_PROXY: false,
      CRON_SECRET: null,
    });
  });

  it('reads the deployment settings', () => {
    const env = validateEnv({
      ...base(),
      THROTTLE_STORE: 'postgres',
      TRUST_PROXY: 'true',
      CRON_SECRET: 'c'.repeat(48),
    });
    expect(env).toMatchObject({
      THROTTLE_STORE: 'postgres',
      TRUST_PROXY: true,
      CRON_SECRET: 'c'.repeat(48),
    });
  });

  it('parses numbers and booleans from strings', () => {
    const env = validateEnv({
      ...base(),
      PORT: '8080',
      ACCESS_TOKEN_TTL: '600',
      REFRESH_TOKEN_TTL_DAYS: '7',
      COOKIE_SECURE: ' TRUE ',
    });
    expect(env).toMatchObject({
      PORT: 8080,
      ACCESS_TOKEN_TTL: 600,
      REFRESH_TOKEN_TTL_DAYS: 7,
      COOKIE_SECURE: true,
    });
  });

  it.each([
    [
      'DATABASE_URL missing',
      { DATABASE_URL: undefined },
      /DATABASE_URL is required/,
    ],
    ['JWT_SECRET blank', { JWT_SECRET: '   ' }, /JWT_SECRET is required/],
    [
      'JWT_SECRET too short',
      { JWT_SECRET: 'short' },
      /JWT_SECRET must be a random string/,
    ],
    ['secrets equal', { PRELOGIN_SECRET: JWT }, /must differ/],
    [
      'THROTTLE_STORE unknown',
      { THROTTLE_STORE: 'redis' },
      /THROTTLE_STORE must be one of memory, postgres/,
    ],
    [
      'CRON_SECRET too short',
      { CRON_SECRET: 'short' },
      /CRON_SECRET must be a random string/,
    ],
    ['PORT not an integer', { PORT: '30.5' }, /PORT must be an integer/],
    [
      'ACCESS_TOKEN_TTL too small',
      { ACCESS_TOKEN_TTL: '10' },
      /ACCESS_TOKEN_TTL must be an integer >= 60/,
    ],
    [
      'COOKIE_SECURE not boolean',
      { COOKIE_SECURE: 'yes' },
      /COOKIE_SECURE must be true or false/,
    ],
  ])('throws when %s', (_case, override, message) => {
    expect(() => validateEnv({ ...base(), ...override })).toThrow(message);
  });

  it('never echoes secret values in errors', () => {
    const leaked = 'super-secret-value';
    try {
      validateEnv({ ...base(), JWT_SECRET: leaked });
      expect.unreachable();
    } catch (err) {
      expect((err as Error).message).not.toContain(leaked);
    }
  });
});
