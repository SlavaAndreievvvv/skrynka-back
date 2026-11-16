import { sql } from 'drizzle-orm';
import { createHash } from 'node:crypto';
import {
  createTestApp,
  deleteTestUsers,
  getDb,
  http,
  testNamespace,
  type TestApp,
} from './helpers/app.js';
import { encryptJson } from './helpers/client-crypto.js';
import { refreshCookie, refreshTokenOf } from './helpers/cookies.js';
import { bearer, loginUser, registerUser } from './helpers/users.js';

const ns = testNamespace('storage');
const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

describe('Storage (e2e): the database holds no plaintext', () => {
  let app: TestApp;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await deleteTestUsers(app, ns);
    await app.close();
  });

  it('users / entries / refresh_tokens contain only hashes and ciphertext', async () => {
    const email = `${ns}-s@example.test`;
    const password = 'storage master password';
    const secret = {
      name: 'PLAINTEXT-NAME-k1',
      label: 'api-key',
      value: 'PLAINTEXT-VALUE-k2',
      note: 'PLAINTEXT-NOTE-k3',
    };

    const user = await registerUser(app, email, password);
    await http(app)
      .post('/api/entries')
      .set(bearer(user.accessToken))
      .send(await encryptJson(user.keys.encKey, secret))
      .expect(201);
    const session = await loginUser(app, email, password);
    const rotated = await http(app)
      .post('/api/auth/refresh')
      .set('Cookie', session.cookie)
      .expect(200);
    const issuedTokens = [
      user.cookie,
      session.cookie,
      refreshCookie(rotated),
    ].map(refreshTokenOf);

    const db = getDb(app);
    const [row] = (
      await db.execute(sql`select * from users where email = ${email}`)
    ).rows;
    const entries = (
      await db.execute(sql`select * from entries where user_id = ${row.id}`)
    ).rows;
    const tokens = (
      await db.execute(
        sql`select * from refresh_tokens where user_id = ${row.id}`,
      )
    ).rows;
    const dump = JSON.stringify({ row, entries, tokens });

    for (const forbidden of [
      ...Object.values(secret).filter((v) => v.startsWith('PLAINTEXT')),
      password,
      user.keys.authKey,
      ...issuedTokens,
    ]) {
      expect(dump).not.toContain(forbidden);
    }

    expect(row.auth_hash).toMatch(/^\$argon2id\$/);
    expect(entries).toHaveLength(1);
    // Live token rows are exactly sha256 of tokens we hold.
    const storedHashes = tokens.map((t) => t.token_hash);
    expect(storedHashes.every((h) => /^[0-9a-f]{64}$/.test(String(h)))).toBe(
      true,
    );
    expect(storedHashes).toContain(
      sha256(refreshTokenOf(refreshCookie(rotated))),
    );
  });
});
