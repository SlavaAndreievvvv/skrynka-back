import { fakeKdfSalt } from './fake-kdf.js';

const SECRET = 's'.repeat(48);

describe('fakeKdfSalt', () => {
  it('is deterministic for the same secret and email', () => {
    expect(fakeKdfSalt(SECRET, 'a@b.co')).toBe(fakeKdfSalt(SECRET, 'a@b.co'));
  });

  it('looks like a real salt: base64 of 16 bytes', () => {
    const salt = fakeKdfSalt(SECRET, 'a@b.co');
    expect(salt).toMatch(/^[A-Za-z0-9+/]{22}==$/);
    expect(Buffer.from(salt, 'base64')).toHaveLength(16);
  });

  it('depends on both the email and the secret', () => {
    const salt = fakeKdfSalt(SECRET, 'a@b.co');
    expect(fakeKdfSalt(SECRET, 'c@d.co')).not.toBe(salt);
    expect(fakeKdfSalt('x'.repeat(48), 'a@b.co')).not.toBe(salt);
  });
});
