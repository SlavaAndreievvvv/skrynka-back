import {
  createTestApp,
  deleteTestUsers,
  http,
  testNamespace,
  type TestApp,
} from './helpers/app.js';
import { randomBase64 } from './helpers/client-crypto.js';
import { bearer, ITERATIONS, registerUser } from './helpers/users.js';

const ns = testNamespace('validation');

describe('Validation (e2e) → 400', () => {
  let app: TestApp;
  let token: string;

  beforeAll(async () => {
    app = await createTestApp();
    token = (
      await registerUser(app, `${ns}-v@example.test`, 'validation password')
    ).accessToken;
  });

  afterAll(async () => {
    await deleteTestUsers(app, ns);
    await app.close();
  });

  describe('auth bodies', () => {
    const valid = () => ({
      email: `${ns}-new@example.test`,
      authKey: randomBase64(32),
      kdfSalt: randomBase64(16),
      kdfIterations: ITERATIONS,
    });

    it.each([
      ['an unknown field', { extra: 1 }],
      ['authKey of 31 bytes', { authKey: randomBase64(31) }],
      ['kdfSalt of 15 bytes', { kdfSalt: randomBase64(15) }],
      ['kdfIterations below 100 000', { kdfIterations: 99_999 }],
      ['kdfIterations above 5 000 000', { kdfIterations: 5_000_001 }],
      ['an invalid email', { email: 'not-an-email' }],
    ])('register rejects %s', async (_case, override) => {
      await http(app)
        .post('/api/auth/register')
        .send({ ...valid(), ...override })
        .expect(400);
    });

    it('prelogin rejects an invalid email', async () => {
      await http(app)
        .post('/api/auth/prelogin')
        .send({ email: 'nope' })
        .expect(400);
    });
  });

  describe('entry bodies and ids', () => {
    const iv = randomBase64(12);

    it.each([
      ['an unknown field', { iv, ciphertext: 'AAAA', userId: 'x' }],
      ['an IV of 16 bytes', { iv: randomBase64(16), ciphertext: 'AAAA' }],
      ['non-base64 ciphertext', { iv, ciphertext: 'not base64!' }],
      ['empty ciphertext', { iv, ciphertext: '' }],
      [
        'ciphertext over 100 000 chars',
        { iv, ciphertext: 'A'.repeat(100_004) },
      ],
    ])('POST rejects %s', async (_case, body) => {
      await http(app)
        .post('/api/entries')
        .set(bearer(token))
        .send(body)
        .expect(400);
    });

    it('accepts ciphertext of exactly 100 000 chars', async () => {
      await http(app)
        .post('/api/entries')
        .set(bearer(token))
        .send({ iv, ciphertext: 'A'.repeat(100_000) })
        .expect(201);
    });

    it('rejects a non-UUID id', async () => {
      await http(app)
        .patch('/api/entries/not-a-uuid')
        .set(bearer(token))
        .send({ iv, ciphertext: 'AAAA' })
        .expect(400);
    });
  });
});
