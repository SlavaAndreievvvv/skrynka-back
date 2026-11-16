import { randomBytes } from 'node:crypto';
import { BASE64_PATTERN, base64Pattern, base64UrlPattern } from './base64.js';

const SIZES = Array.from({ length: 49 }, (_, i) => i); // 0..48 bytes

describe('base64Pattern', () => {
  it.each(SIZES)('accepts base64 of exactly %i bytes', (n) => {
    expect(base64Pattern(n).test(randomBytes(n).toString('base64'))).toBe(true);
  });

  it.each(SIZES.filter((n) => n > 0))('rejects base64 of %i bytes ± 1', (n) => {
    const pattern = base64Pattern(n);
    expect(pattern.test(randomBytes(n - 1).toString('base64'))).toBe(false);
    expect(pattern.test(randomBytes(n + 1).toString('base64'))).toBe(false);
  });

  it('pins the sizes used by the API', () => {
    expect(base64Pattern(32).source).toBe(
      '^[A-Za-z0-9+/]{40}[A-Za-z0-9+/]{3}=$',
    ); // 44 chars
    expect(randomBytes(16).toString('base64')).toMatch(base64Pattern(16)); // 24 chars
    expect(randomBytes(12).toString('base64')).toMatch(base64Pattern(12)); // 16 chars
  });

  it('rejects base64url and whitespace', () => {
    expect(base64Pattern(3).test('-_-_')).toBe(false);
    expect(base64Pattern(3).test(' AAAA')).toBe(false);
  });
});

describe('base64UrlPattern', () => {
  it.each(SIZES)('accepts unpadded base64url of exactly %i bytes', (n) => {
    expect(base64UrlPattern(n).test(randomBytes(n).toString('base64url'))).toBe(
      true,
    );
  });

  it('rejects standard base64 alphabet and padding', () => {
    expect(base64UrlPattern(1).test('A=')).toBe(false);
    expect(base64UrlPattern(3).test('A+/A')).toBe(false);
  });
});

describe('BASE64_PATTERN', () => {
  it('accepts any well-formed base64', () => {
    for (const n of SIZES) {
      expect(BASE64_PATTERN.test(randomBytes(n).toString('base64'))).toBe(true);
    }
  });

  it.each(['abc', 'abcde', 'ab=c', 'not base64!', 'AAAA===='])(
    'rejects %j',
    (s) => {
      expect(BASE64_PATTERN.test(s)).toBe(false);
    },
  );
});
