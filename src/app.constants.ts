import { MINUTE_MS } from './common/time.js';

/** Global route prefix; every endpoint lives under `/api`. */
export const API_PREFIX = 'api';

/** Default rate limit for every route (per IP, per endpoint). */
export const GLOBAL_THROTTLE = { name: 'default', ttl: MINUTE_MS, limit: 120 };
