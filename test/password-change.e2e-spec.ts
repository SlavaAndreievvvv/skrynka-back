import { randomUUID } from 'node:crypto';
import {
  createTestApp,
  deleteTestUsers,
  http,
  testNamespace,
  type TestApp,
} from './helpers/app.js';
import {
  decryptJson,
  deriveKeys,
  encryptJson,
  randomBase64,
} from './helpers/client-crypto.js';
import { refreshCookie } from './helpers/cookies.js';
import {
  bearer,
  ITERATIONS,
  loginUser,
  registerUser,
  type TestUser,
} from './helpers/users.js';

const PATH = '/api/account/password';
const ns = testNamespace('pwchange');
const oldPassword = 'old master password';
const newPassword = 'brand new master password';

/** ~90 KB of base64: each entry fits /entries, together they exceed the default 100 KB body limit. */
const BIG_NOTE = 'x'.repeat(65_000);

interface StoredEntry {
  id: string;
  iv: string;
  ciphertext: string;
}

describe('Master-password change (e2e)', () => {
  let app: TestApp;
  let alice: TestUser;
  let bob: TestUser;
  let bobEntryId: string;

  const listEntries = async (accessToken: string): Promise<StoredEntry[]> => {
    const res = await http(app)
      .get('/api/entries')
      .set(bearer(accessToken))
      .expect(200);
    return res.body;
  };

  const createEntry = async (user: TestUser, secret: unknown) => {
    const res = await http(app)
      .post('/api/entries')
      .set(bearer(user.accessToken))
      .send(await encryptJson(user.keys.encKey, secret))
      .expect(201);
    return res.body as StoredEntry;
  };

  /** The client side of a change: new salt and keys, every entry re-encrypted. */
  const buildChange = async (user: TestUser, entries: StoredEntry[]) => {
    const newKdfSalt = randomBase64(16);
    const newKeys = await deriveKeys(newPassword, newKdfSalt, ITERATIONS);
    const reencrypted = await Promise.all(
      entries.map(async (entry) => ({
        id: entry.id,
        ...(await encryptJson(
          newKeys.encKey,
          await decryptJson(user.keys.encKey, entry),
        )),
      })),
    );
    const body = {
      currentAuthKey: user.keys.authKey,
      newAuthKey: newKeys.authKey,
      newKdfSalt,
      newKdfIterations: ITERATIONS,
      entries: reencrypted,
    };
    return { body, newKeys };
  };

  beforeAll(async () => {
    app = await createTestApp();
    alice = await registerUser(app, `${ns}-alice@example.test`, oldPassword);
    bob = await registerUser(app, `${ns}-bob@example.test`, oldPassword);
    await createEntry(alice, { name: 'one', note: BIG_NOTE });
    await createEntry(alice, { name: 'two', note: BIG_NOTE });
    await createEntry(alice, { name: 'three', note: BIG_NOTE });
    bobEntryId = (await createEntry(bob, { name: 'bob' })).id;
  });

  afterAll(async () => {
    await deleteTestUsers(app, ns);
    await app.close();
  });

  it('401 without an access token', async () => {
    await http(app).post(PATH).send({}).expect(401);
  });

  it('400 for a malformed body or extra fields', async () => {
    const { body } = await buildChange(alice, []);
    await http(app)
      .post(PATH)
      .set(bearer(alice.accessToken))
      .send({
        ...body,
        entries: [{ id: 'not-a-uuid', iv: 'x', ciphertext: 'y' }],
      })
      .expect(400);
    await http(app)
      .post(PATH)
      .set(bearer(alice.accessToken))
      .send({ ...body, masterPassword: 'never' })
      .expect(400);
  });

  it('403 for a wrong current password; nothing changes', async () => {
    const entries = await listEntries(alice.accessToken);
    const { body } = await buildChange(alice, entries);
    const wrongKeys = await deriveKeys(
      'not my password!',
      alice.kdfSalt,
      ITERATIONS,
    );
    await http(app)
      .post(PATH)
      .set(bearer(alice.accessToken))
      .send({ ...body, currentAuthKey: wrongKeys.authKey })
      .expect(403);
    await loginUser(app, alice.email, oldPassword);
    expect(await listEntries(alice.accessToken)).toEqual(entries);
  });

  it('409 unless exactly all own entries are sent (missing, foreign, duplicate)', async () => {
    const entries = await listEntries(alice.accessToken);
    const { body } = await buildChange(alice, entries);
    const [first, second] = body.entries;
    const variants = [
      body.entries.slice(1),
      [{ ...first, id: bobEntryId }, ...body.entries.slice(1)],
      [first, first, second],
    ];
    for (const entriesVariant of variants) {
      await http(app)
        .post(PATH)
        .set(bearer(alice.accessToken))
        .send({ ...body, entries: entriesVariant })
        .expect(409);
    }
    await loginUser(app, alice.email, oldPassword);
    expect(await listEntries(alice.accessToken)).toEqual(entries);
  });

  it('only this route accepts a large body; /entries keeps the default limit', async () => {
    await http(app)
      .post('/api/entries')
      .set(bearer(alice.accessToken))
      .send({ iv: randomBase64(12), ciphertext: 'A'.repeat(150_000) })
      .expect(413);
  });

  it('a body above the 4 MB route limit (Vercel accepts 4.5 MB) → 413', async () => {
    const huge = {
      id: randomUUID(),
      iv: randomBase64(12),
      ciphertext: 'A'.repeat(90_000),
    };
    await http(app)
      .post(PATH)
      .set(bearer(alice.accessToken))
      .send({ entries: Array.from({ length: 50 }, () => huge) })
      .expect(413);
  });

  it('success: new password works, old one and every old session do not, data re-encrypted', async () => {
    const otherDevice = await loginUser(app, alice.email, oldPassword);
    const entries = await listEntries(alice.accessToken);
    const { body, newKeys } = await buildChange(alice, entries);
    expect(JSON.stringify(body).length).toBeGreaterThan(200_000);

    const res = await http(app)
      .post(PATH)
      .set(bearer(alice.accessToken))
      .send(body)
      .expect(200);
    expect(Object.keys(res.body)).toEqual(['accessToken']);
    const newCookie = refreshCookie(res);

    // Old access tokens (this tab and the other device) are rejected at once.
    await http(app)
      .get('/api/entries')
      .set(bearer(alice.accessToken))
      .expect(401);
    await http(app)
      .get('/api/entries')
      .set(bearer(otherDevice.accessToken))
      .expect(401);
    // Old refresh tokens are gone; the new one works.
    for (const oldCookie of [alice.cookie, otherDevice.cookie]) {
      await http(app)
        .post('/api/auth/refresh')
        .set('Cookie', oldCookie)
        .expect(401);
    }
    await http(app)
      .post('/api/auth/refresh')
      .set('Cookie', newCookie)
      .expect(200);

    // The old password no longer logs in; the new one does and decrypts everything.
    const oldKeys = await deriveKeys(oldPassword, body.newKdfSalt, ITERATIONS);
    await http(app)
      .post('/api/auth/login')
      .send({ email: alice.email, authKey: oldKeys.authKey })
      .expect(401);
    const session = await loginUser(app, alice.email, newPassword);
    expect(session.keys.authKey).toBe(newKeys.authKey);

    const reencrypted = await listEntries(session.accessToken);
    expect(reencrypted.map((entry) => entry.id).sort()).toEqual(
      entries.map((entry) => entry.id).sort(),
    );
    const names = await Promise.all(
      reencrypted.map(
        async (entry) =>
          (await decryptJson<{ name: string }>(newKeys.encKey, entry)).name,
      ),
    );
    expect(names.sort()).toEqual(['one', 'three', 'two']);
    await expect(
      decryptJson(alice.keys.encKey, reencrypted[0]),
    ).rejects.toThrow();
  });

  it("another user's vault and sessions are untouched", async () => {
    const entries = await listEntries(bob.accessToken);
    expect(entries.map((entry) => entry.id)).toEqual([bobEntryId]);
    await expect(decryptJson(bob.keys.encKey, entries[0])).resolves.toEqual({
      name: 'bob',
    });
  });
});
