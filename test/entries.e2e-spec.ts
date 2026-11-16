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
} from './helpers/client-crypto.js';
import {
  bearer,
  ITERATIONS,
  registerUser,
  type TestUser,
} from './helpers/users.js';

const ns = testNamespace('entries');
const plain = {
  name: 'Gmail',
  label: 'password',
  value: 's3cr3t',
  note: 'personal',
};

describe('Entries (e2e)', () => {
  let app: TestApp;
  let alice: TestUser;
  let bob: TestUser;
  let entryId: string;

  beforeAll(async () => {
    app = await createTestApp();
    alice = await registerUser(
      app,
      `${ns}-alice@example.test`,
      'alice long password',
    );
    bob = await registerUser(
      app,
      `${ns}-bob@example.test`,
      'bob long password!',
    );
  });

  afterAll(async () => {
    await deleteTestUsers(app, ns);
    await app.close();
  });

  it('401 without a valid access token (incl. alg=none)', async () => {
    const b64u = (o: object) =>
      Buffer.from(JSON.stringify(o)).toString('base64url');
    const unsigned = `${b64u({ alg: 'none', typ: 'JWT' })}.${b64u({ sub: crypto.randomUUID(), email: 'x@y.z' })}.`;

    await http(app).get('/api/entries').expect(401);
    await http(app).get('/api/entries').set(bearer('garbage')).expect(401);
    await http(app).get('/api/entries').set(bearer(unsigned)).expect(401);
  });

  it('creates an entry and returns it in the list; it decrypts with the right key', async () => {
    const payload = await encryptJson(alice.keys.encKey, plain);
    const created = await http(app)
      .post('/api/entries')
      .set(bearer(alice.accessToken))
      .send(payload)
      .expect(201);
    expect(created.body).toEqual({
      id: expect.any(String),
      ...payload,
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
    entryId = created.body.id;

    const list = await http(app)
      .get('/api/entries')
      .set(bearer(alice.accessToken))
      .expect(200);
    expect(list.body).toHaveLength(1);
    expect(await decryptJson(alice.keys.encKey, list.body[0])).toEqual(plain);
  });

  it('a wrong key cannot decrypt (AES-GCM authentication fails)', async () => {
    const list = await http(app)
      .get('/api/entries')
      .set(bearer(alice.accessToken));
    const wrong = await deriveKeys(
      'wrong password!!',
      alice.kdfSalt,
      ITERATIONS,
    );
    await expect(decryptJson(wrong.encKey, list.body[0])).rejects.toThrow();
  });

  it('PATCH stores a re-encryption with a fresh IV and bumps updatedAt', async () => {
    const [before] = (
      await http(app).get('/api/entries').set(bearer(alice.accessToken))
    ).body;
    const payload = await encryptJson(alice.keys.encKey, {
      ...plain,
      note: 'v2',
    });
    expect(payload.iv).not.toBe(before.iv);

    const res = await http(app)
      .patch(`/api/entries/${entryId}`)
      .set(bearer(alice.accessToken))
      .send(payload)
      .expect(200);
    expect(res.body.iv).toBe(payload.iv);
    expect(Date.parse(res.body.updatedAt)).toBeGreaterThan(
      Date.parse(before.updatedAt),
    );
    expect(await decryptJson(alice.keys.encKey, res.body)).toEqual({
      ...plain,
      note: 'v2',
    });
  });

  it("another user doesn't see the entry and gets 404 on PATCH/DELETE", async () => {
    const list = await http(app)
      .get('/api/entries')
      .set(bearer(bob.accessToken))
      .expect(200);
    expect(list.body).toEqual([]);

    const payload = await encryptJson(bob.keys.encKey, {
      name: 'x',
      label: 'pin',
      value: '1',
    });
    await http(app)
      .patch(`/api/entries/${entryId}`)
      .set(bearer(bob.accessToken))
      .send(payload)
      .expect(404);
    await http(app)
      .delete(`/api/entries/${entryId}`)
      .set(bearer(bob.accessToken))
      .expect(404);

    const own = await http(app)
      .get('/api/entries')
      .set(bearer(alice.accessToken));
    expect(own.body).toHaveLength(1);
  });

  it('DELETE own entry → 204, then 404; unknown id → 404', async () => {
    await http(app)
      .delete(`/api/entries/${entryId}`)
      .set(bearer(alice.accessToken))
      .expect(204);
    await http(app)
      .delete(`/api/entries/${entryId}`)
      .set(bearer(alice.accessToken))
      .expect(404);
    await http(app)
      .delete(`/api/entries/${crypto.randomUUID()}`)
      .set(bearer(alice.accessToken))
      .expect(404);
  });
});
