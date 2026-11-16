import { createHmac, hkdfSync, pbkdf2Sync } from 'node:crypto';
import { VECTOR_V1 as V } from '../fixtures/crypto-vector-v1.js';
import { decryptJson, deriveKeys } from './client-crypto.js';

/**
 * The e2e tests use this helper to play the browser client. These checks pin it
 * to the shared vector, so it stays in lockstep with skrynka-front/core/crypto.
 */
describe('client-crypto test helper (shared vector v1)', () => {
  it('derives the vector authKey', async () => {
    const { authKey } = await deriveKeys(
      V.password,
      V.kdfSalt,
      V.kdfIterations,
    );
    expect(authKey).toBe(V.authKey);
  });

  it('normalizes the password with NFKC', async () => {
    const { authKey } = await deriveKeys(
      V.passwordNfkcEquivalent,
      V.kdfSalt,
      V.kdfIterations,
    );
    expect(authKey).toBe(V.authKey);
  });

  it('decrypts the vector entry', async () => {
    const { encKey } = await deriveKeys(V.password, V.kdfSalt, V.kdfIterations);
    expect(await decryptJson(encKey, V.entry)).toEqual(V.plaintext);
  });

  it('the vector matches an independent node:crypto derivation', () => {
    const master = pbkdf2Sync(
      Buffer.from(V.password.normalize('NFKC'), 'utf8'),
      Buffer.from(V.kdfSalt, 'base64'),
      V.kdfIterations,
      32,
      'sha256',
    );
    const authKey = Buffer.from(
      hkdfSync('sha256', master, Buffer.alloc(32), 'skrynka/auth', 32),
    ).toString('base64');
    expect(authKey).toBe(V.authKey);
    // Sanity: HKDF info separates the keys.
    expect(createHmac('sha256', master).digest('base64')).not.toBe(authKey);
  });
});
