/**
 * Fail-fast validation of environment variables (no extra deps).
 * Error messages name the variable but never echo its value.
 */
export interface Env {
  DATABASE_URL: string;
  PORT: number;
  WEB_ORIGIN: string;
  JWT_SECRET: string;
  PRELOGIN_SECRET: string;
  ACCESS_TOKEN_TTL: number;
  REFRESH_TOKEN_TTL_DAYS: number;
  COOKIE_SECURE: boolean;
  THROTTLE_STORE: ThrottleStore;
  TRUST_PROXY: boolean;
  CRON_SECRET: string | null;
}

export const THROTTLE_STORES = ['memory', 'postgres'] as const;
export type ThrottleStore = (typeof THROTTLE_STORES)[number];

type RawEnv = Record<string, unknown>;

const MIN_SECRET_LENGTH = 32;

function isBlank(value: unknown): boolean {
  return (
    value === undefined || (typeof value === 'string' && value.trim() === '')
  );
}

function readString(raw: RawEnv, key: string): string {
  const value = raw[key];
  if (typeof value !== 'string' || isBlank(value)) {
    throw new Error(`Env: ${key} is required`);
  }
  return value.trim();
}

function readSecret(raw: RawEnv, key: string): string {
  const value = readString(raw, key);
  if (value.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `Env: ${key} must be a random string of ${MIN_SECRET_LENGTH}+ chars`,
    );
  }
  return value;
}

function readInt(
  raw: RawEnv,
  key: string,
  min: number,
  fallback: number,
): number {
  const value = raw[key];
  if (isBlank(value)) return fallback;
  const n = Number(value);
  if (!Number.isInteger(n) || n < min) {
    throw new Error(`Env: ${key} must be an integer >= ${min}`);
  }
  return n;
}

function readBoolean(raw: RawEnv, key: string, fallback: boolean): boolean {
  const value = raw[key];
  if (isBlank(value)) return fallback;
  const normalized =
    typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (normalized === 'true') return true;
  if (normalized === 'false') return false;
  throw new Error(`Env: ${key} must be true or false`);
}

function readThrottleStore(raw: RawEnv): ThrottleStore {
  const value = raw.THROTTLE_STORE;
  if (isBlank(value)) return 'memory';
  const store = THROTTLE_STORES.find((candidate) => candidate === value);
  if (store === undefined) {
    throw new Error(
      `Env: THROTTLE_STORE must be one of ${THROTTLE_STORES.join(', ')}`,
    );
  }
  return store;
}

function readOptionalSecret(raw: RawEnv, key: string): string | null {
  if (isBlank(raw[key])) return null;
  return readSecret(raw, key);
}

export function validateEnv(raw: RawEnv): Env {
  const env: Env = {
    DATABASE_URL: readString(raw, 'DATABASE_URL'),
    PORT: readInt(raw, 'PORT', 1, 3000),
    WEB_ORIGIN: readString(raw, 'WEB_ORIGIN'),
    JWT_SECRET: readSecret(raw, 'JWT_SECRET'),
    PRELOGIN_SECRET: readSecret(raw, 'PRELOGIN_SECRET'),
    ACCESS_TOKEN_TTL: readInt(raw, 'ACCESS_TOKEN_TTL', 60, 900),
    REFRESH_TOKEN_TTL_DAYS: readInt(raw, 'REFRESH_TOKEN_TTL_DAYS', 1, 30),
    COOKIE_SECURE: readBoolean(raw, 'COOKIE_SECURE', false),
    THROTTLE_STORE: readThrottleStore(raw),
    TRUST_PROXY: readBoolean(raw, 'TRUST_PROXY', false),
    CRON_SECRET: readOptionalSecret(raw, 'CRON_SECRET'),
  };
  if (env.JWT_SECRET === env.PRELOGIN_SECRET) {
    throw new Error('Env: JWT_SECRET and PRELOGIN_SECRET must differ');
  }
  return env;
}
