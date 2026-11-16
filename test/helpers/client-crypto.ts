/**
 * Test-only simulation of the browser client's crypto (CLAUDE.md "Виведення ключів").
 * Uses Node's WebCrypto, same primitives as the frontend.
 */
const subtle = globalThis.crypto.subtle;
const enc = new TextEncoder();

export const toBase64 = (bytes: ArrayBuffer | Uint8Array) =>
  Buffer.from(
    bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes),
  ).toString('base64');
export const fromBase64 = (s: string) =>
  new Uint8Array(Buffer.from(s, 'base64'));
export const randomBase64 = (n: number) =>
  toBase64(globalThis.crypto.getRandomValues(new Uint8Array(n)));

export interface ClientKeys {
  encKey: CryptoKey;
  authKey: string;
}

export async function deriveKeys(
  password: string,
  kdfSalt: string,
  iterations: number,
): Promise<ClientKeys> {
  const pw = await subtle.importKey(
    'raw',
    enc.encode(password.normalize('NFKC')),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const masterBits = await subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: fromBase64(kdfSalt), iterations },
    pw,
    256,
  );
  const master = await subtle.importKey('raw', masterBits, 'HKDF', false, [
    'deriveKey',
    'deriveBits',
  ]);
  const hkdf = (info: string) => ({
    name: 'HKDF',
    hash: 'SHA-256',
    salt: new Uint8Array(32),
    info: enc.encode(info),
  });
  const encKey = await subtle.deriveKey(
    hkdf('skrynka/enc'),
    master,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
  const authBits = await subtle.deriveBits(hkdf('skrynka/auth'), master, 256);
  return { encKey, authKey: toBase64(authBits) };
}

export async function encryptJson(key: CryptoKey, data: unknown) {
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const ct = await subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    enc.encode(JSON.stringify(data)),
  );
  return { iv: toBase64(iv), ciphertext: toBase64(ct) };
}

export async function decryptJson<T>(
  key: CryptoKey,
  payload: { iv: string; ciphertext: string },
): Promise<T> {
  const pt = await subtle.decrypt(
    { name: 'AES-GCM', iv: fromBase64(payload.iv) },
    key,
    fromBase64(payload.ciphertext),
  );
  return JSON.parse(new TextDecoder().decode(pt)) as T;
}
