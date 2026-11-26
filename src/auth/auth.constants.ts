import { MINUTE_MS } from '../common/time.js';

export const AUTH_ROUTE = 'auth';

/**
 * PBKDF2 iterations reported for unknown emails by /auth/prelogin.
 * Must equal the client's default, otherwise the fake answer is distinguishable.
 */
export const DEFAULT_KDF_ITERATIONS = 600_000;
export const MIN_KDF_ITERATIONS = 100_000;
export const MAX_KDF_ITERATIONS = 5_000_000;

/** Byte sizes of client-generated values (sent as base64). */
export const AUTH_KEY_BYTES = 32;
export const KDF_SALT_BYTES = 16;
export const REFRESH_TOKEN_BYTES = 32;

export const REFRESH_COOKIE_NAME = 'skrynka_rt';

/** Per IP, per endpoint. */
export const AUTH_THROTTLE = { default: { limit: 10, ttl: MINUTE_MS } };
export const REFRESH_THROTTLE = { default: { limit: 30, ttl: MINUTE_MS } };

/** Master-password change: POST /api/account/password (an authenticated, refreshable route). */
export const ACCOUNT_ROUTE = 'account';
export const PASSWORD_ROUTE = 'password';
/** Every re-encrypted entry in one request; Vercel Functions accept at most 4.5 MB. */
export const PASSWORD_CHANGE_BODY_LIMIT = '4mb';
export const MAX_REENCRYPTED_ENTRIES = 10_000;
