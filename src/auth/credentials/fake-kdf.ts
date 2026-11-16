import { createHmac } from 'node:crypto';
import { KDF_SALT_BYTES } from '../auth.constants.js';

/**
 * Deterministic salt for an email that has no account: the first 16 bytes of
 * HMAC-SHA256(secret, email), base64. Prelogin returns it so the endpoint
 * does not reveal whether an email is registered.
 */
export function buildFakeKdfSalt(secret: string, email: string): string {
  return createHmac('sha256', secret)
    .update(email)
    .digest()
    .subarray(0, KDF_SALT_BYTES)
    .toString('base64');
}
