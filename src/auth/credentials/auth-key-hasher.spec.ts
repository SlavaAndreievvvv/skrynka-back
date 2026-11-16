import argon2 from 'argon2';
import { randomBytes } from 'node:crypto';
import { AuthKeyHasher } from './auth-key-hasher.js';

const authKey = () => randomBytes(32).toString('base64');

describe('AuthKeyHasher', () => {
  const hasher = new AuthKeyHasher();

  beforeAll(async () => {
    await hasher.onModuleInit();
  });

  it('hashes with argon2id and a per-hash salt', async () => {
    const key = authKey();
    const [h1, h2] = await Promise.all([hasher.hash(key), hasher.hash(key)]);
    expect(h1).toMatch(/^\$argon2id\$/);
    expect(h1).not.toBe(h2);
    expect(h1).not.toContain(key);
  });

  it('verifies the right key and rejects a wrong one', async () => {
    const key = authKey();
    const hash = await hasher.hash(key);
    await expect(hasher.verify(hash, key)).resolves.toBe(true);
    await expect(hasher.verify(hash, authKey())).resolves.toBe(false);
  });

  it('returns false for an unknown user (null hash), still running a real argon2 verify', async () => {
    const spy = vi.spyOn(argon2, 'verify');
    await expect(hasher.verify(null, authKey())).resolves.toBe(false);
    expect(spy).toHaveBeenCalledOnce();
    expect(spy.mock.calls[0][0]).toMatch(/^\$argon2id\$/);
    spy.mockRestore();
  });

  it('returns false instead of throwing on a corrupt stored hash', async () => {
    await expect(hasher.verify('not-a-hash', authKey())).resolves.toBe(false);
  });
});
