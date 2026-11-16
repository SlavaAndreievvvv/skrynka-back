import { buildFakeKdfSalt } from './fake-kdf.js';

const SECRET = 's'.repeat(48);

describe('buildFakeKdfSalt', () => {
  it('is deterministic for the same secret and email', () => {
    expect(buildFakeKdfSalt(SECRET, 'a@b.co')).toBe(
      buildFakeKdfSalt(SECRET, 'a@b.co'),
    );
  });

  it('looks like a real salt: base64 of 16 bytes', () => {
    const salt = buildFakeKdfSalt(SECRET, 'a@b.co');
    expect(salt).toMatch(/^[A-Za-z0-9+/]{22}==$/);
    expect(Buffer.from(salt, 'base64')).toHaveLength(16);
  });

  it('depends on both the email and the secret', () => {
    const salt = buildFakeKdfSalt(SECRET, 'a@b.co');
    expect(buildFakeKdfSalt(SECRET, 'c@d.co')).not.toBe(salt);
    expect(buildFakeKdfSalt('x'.repeat(48), 'a@b.co')).not.toBe(salt);
  });
});
