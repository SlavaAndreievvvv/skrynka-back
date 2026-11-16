import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { randomBytes } from 'node:crypto';
import { RegisterDto } from '../../auth/dto/register.dto.js';
import { EntryPayloadDto } from '../../entries/dto/entry-payload.dto.js';
import { normalizeEmail } from './decorators.js';

async function errorsOf<T extends object>(cls: new () => T, plain: object) {
  const instance = plainToInstance(cls, plain);
  return { instance, errors: await validate(instance) };
}

const b64 = (n: number) => randomBytes(n).toString('base64');
const validRegister = () => ({
  email: 'user@example.com',
  authKey: b64(32),
  kdfSalt: b64(16),
  kdfIterations: 600_000,
});

describe('normalizeEmail', () => {
  it('trims and lowercases strings', () => {
    expect(normalizeEmail('  Foo@Example.COM ')).toBe('foo@example.com');
  });

  it('passes non-strings through for the validators to reject', () => {
    expect(normalizeEmail(42)).toBe(42);
    expect(normalizeEmail(undefined)).toBeUndefined();
  });
});

describe('@IsNormalizedEmail / @IsBase64Bytes (RegisterDto)', () => {
  it('accepts a valid body and normalizes the email', async () => {
    const { instance, errors } = await errorsOf(RegisterDto, {
      ...validRegister(),
      email: ' User@Example.com ',
    });
    expect(errors).toEqual([]);
    expect(instance.email).toBe('user@example.com');
  });

  it('rejects an email longer than 254 chars', async () => {
    const { errors } = await errorsOf(RegisterDto, {
      ...validRegister(),
      email: `${'a'.repeat(250)}@example.com`,
    });
    expect(errors.map((e) => e.property)).toEqual(['email']);
  });

  it('names the property and byte size in the message', async () => {
    const { errors } = await errorsOf(RegisterDto, {
      ...validRegister(),
      authKey: b64(31),
    });
    expect(errors).toHaveLength(1);
    expect(Object.values(errors[0].constraints ?? {})).toContain(
      'authKey must be base64 of 32 bytes',
    );
  });
});

describe('@IsBase64Data (EntryPayloadDto)', () => {
  const iv = b64(12);

  it.each([
    ['empty', ''],
    ['too long', 'A'.repeat(100_004)],
    ['not base64', 'abc!'],
  ])('rejects %s ciphertext', async (_case, ciphertext) => {
    const { errors } = await errorsOf(EntryPayloadDto, { iv, ciphertext });
    expect(errors.map((e) => e.property)).toEqual(['ciphertext']);
  });

  it('accepts ciphertext at the length limit', async () => {
    const { errors } = await errorsOf(EntryPayloadDto, {
      iv,
      ciphertext: 'A'.repeat(100_000),
    });
    expect(errors).toEqual([]);
  });
});
