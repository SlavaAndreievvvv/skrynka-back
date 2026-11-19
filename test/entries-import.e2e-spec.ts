import {
  createTestApp,
  deleteTestUsers,
  http,
  testNamespace,
  type TestApp,
} from './helpers/app.js';
import {
  decryptJson,
  encryptJson,
  randomBase64,
} from './helpers/client-crypto.js';
import { bearer, registerUser, type TestUser } from './helpers/users.js';

const PATH = '/api/entries/import';
const MAX_BATCH = 500;
const ns = testNamespace('import');

describe('Entries import (e2e)', () => {
  let app: TestApp;
  let alice: TestUser;
  let bob: TestUser;

  const listEntries = async (user: TestUser) => {
    const res = await http(app)
      .get('/api/entries')
      .set(bearer(user.accessToken))
      .expect(200);
    return res.body as { id: string; iv: string; ciphertext: string }[];
  };

  beforeAll(async () => {
    app = await createTestApp();
    alice = await registerUser(
      app,
      `${ns}-alice@example.test`,
      'alice password',
    );
    bob = await registerUser(app, `${ns}-bob@example.test`, 'bob password!!');
  });

  afterAll(async () => {
    await deleteTestUsers(app, ns);
    await app.close();
  });

  it('401 without an access token', async () => {
    await http(app).post(PATH).send({ entries: [] }).expect(401);
  });

  it('400 for an empty batch, an oversized batch, a bad entry or extra fields — and nothing is stored', async () => {
    const valid = await encryptJson(alice.keys.encKey, { name: 'ok' });
    const bodies = [
      { entries: [] },
      { entries: Array.from({ length: MAX_BATCH + 1 }, () => valid) },
      { entries: [valid, { iv: 'short', ciphertext: valid.ciphertext }] },
      { entries: [{ ...valid, userId: bob.email }] },
      { entries: [valid], extra: true },
    ];
    for (const body of bodies) {
      await http(app)
        .post(PATH)
        .set(bearer(alice.accessToken))
        .send(body)
        .expect(400);
    }
    expect(await listEntries(alice)).toEqual([]);
  });

  it('201: stores the whole batch for the caller only; a body above 100 KB is accepted', async () => {
    const note = 'n'.repeat(1_000);
    const entries = await Promise.all(
      Array.from({ length: MAX_BATCH }, (_, index) =>
        encryptJson(alice.keys.encKey, { name: `entry ${index}`, note }),
      ),
    );
    const res = await http(app)
      .post(PATH)
      .set(bearer(alice.accessToken))
      .send({ entries })
      .expect(201);
    expect(JSON.stringify({ entries }).length).toBeGreaterThan(100_000);
    expect(res.body).toHaveLength(MAX_BATCH);
    expect(Object.keys(res.body[0]).sort()).toEqual([
      'ciphertext',
      'createdAt',
      'id',
      'iv',
      'updatedAt',
    ]);

    const stored = await listEntries(alice);
    expect(stored).toHaveLength(MAX_BATCH);
    await expect(
      decryptJson(alice.keys.encKey, stored[0]),
    ).resolves.toMatchObject({ note });
    expect(await listEntries(bob)).toEqual([]);
  });

  it('a body above the 4 MB route limit is rejected (413) and stores nothing', async () => {
    const before = (await listEntries(bob)).length;
    const huge = { iv: randomBase64(12), ciphertext: 'A'.repeat(90_000) };
    await http(app)
      .post(PATH)
      .set(bearer(bob.accessToken))
      .send({ entries: Array.from({ length: 50 }, () => huge) })
      .expect(413);
    expect(await listEntries(bob)).toHaveLength(before);
  });
});
