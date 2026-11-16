import {
  createTestApp,
  deleteTestUsers,
  http,
  testNamespace,
  type TestApp,
} from './helpers/app.js';
import { deriveKeys, randomBase64 } from './helpers/client-crypto.js';
import { refreshCookie, refreshCookieLine } from './helpers/cookies.js';
import {
  bearer,
  ITERATIONS,
  loginUser,
  type TestUser,
} from './helpers/users.js';

const ns = testNamespace('auth');
const email = `${ns}-a@example.test`;
const password = 'correct horse battery staple';

describe('Auth (e2e)', () => {
  let app: TestApp;
  let user: TestUser;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await deleteTestUsers(app, ns);
    await app.close();
  });

  describe('prelogin', () => {
    it('returns the same fake salt for an unknown email (normalized)', async () => {
      const ghost = `${ns}-ghost@example.test`;
      const r1 = await http(app)
        .post('/api/auth/prelogin')
        .send({ email: ghost })
        .expect(200);
      const r2 = await http(app)
        .post('/api/auth/prelogin')
        .send({ email: `  ${ghost.toUpperCase()} ` })
        .expect(200);
      const other = await http(app)
        .post('/api/auth/prelogin')
        .send({ email: `${ns}-ghost2@example.test` })
        .expect(200);

      expect(r1.body).toEqual({
        kdfSalt: expect.stringMatching(/^[A-Za-z0-9+/]{22}==$/),
        kdfIterations: ITERATIONS,
      });
      expect(r2.body).toEqual(r1.body);
      expect(other.body.kdfSalt).not.toBe(r1.body.kdfSalt);
    });
  });

  describe('register', () => {
    it('201 with only accessToken in the body and a locked-down refresh cookie', async () => {
      const kdfSalt = randomBase64(16);
      const keys = await deriveKeys(password, kdfSalt, ITERATIONS);
      const res = await http(app)
        .post('/api/auth/register')
        .send({
          email,
          authKey: keys.authKey,
          kdfSalt,
          kdfIterations: ITERATIONS,
        })
        .expect(201);

      expect(Object.keys(res.body)).toEqual(['accessToken']);
      const line = refreshCookieLine(res);
      expect(line).toMatch(/HttpOnly/i);
      expect(line).toMatch(/SameSite=Strict/i);
      expect(line).toMatch(/Path=\/api\/auth(;|$)/i);
      user = {
        email,
        password,
        kdfSalt,
        keys,
        accessToken: res.body.accessToken,
        cookie: refreshCookie(res),
      };
    });

    it('409 for an email that is already registered (also after normalization)', async () => {
      const body = {
        authKey: randomBase64(32),
        kdfSalt: randomBase64(16),
        kdfIterations: ITERATIONS,
      };
      await http(app)
        .post('/api/auth/register')
        .send({ ...body, email })
        .expect(409);
      await http(app)
        .post('/api/auth/register')
        .send({ ...body, email: ` ${email.toUpperCase()} ` })
        .expect(409);
    });

    it('prelogin then returns the stored salt and iterations', async () => {
      const res = await http(app)
        .post('/api/auth/prelogin')
        .send({ email })
        .expect(200);
      expect(res.body).toEqual({
        kdfSalt: user.kdfSalt,
        kdfIterations: ITERATIONS,
      });
    });
  });

  describe('login', () => {
    it('401 for a wrong password and for an unknown email', async () => {
      const wrong = await deriveKeys(
        'wrong password!!',
        user.kdfSalt,
        ITERATIONS,
      );
      await http(app)
        .post('/api/auth/login')
        .send({ email, authKey: wrong.authKey })
        .expect(401);
      await http(app)
        .post('/api/auth/login')
        .send({ email: `${ns}-nobody@example.test`, authKey: wrong.authKey })
        .expect(401);
    });

    it('200 with the correct password; the access token opens /entries', async () => {
      const session = await loginUser(app, email, password);
      await http(app)
        .get('/api/entries')
        .set(bearer(session.accessToken))
        .expect(200);
    });
  });

  describe('refresh and logout', () => {
    it('rotates: a used refresh token is rejected, the new one works', async () => {
      const { cookie: c1 } = await loginUser(app, email, password);

      const r1 = await http(app)
        .post('/api/auth/refresh')
        .set('Cookie', c1)
        .expect(200);
      const c2 = refreshCookie(r1);
      expect(c2).not.toBe(c1);
      await http(app)
        .get('/api/entries')
        .set(bearer(r1.body.accessToken))
        .expect(200);

      await http(app).post('/api/auth/refresh').set('Cookie', c1).expect(401);
      await http(app).post('/api/auth/refresh').set('Cookie', c2).expect(200);
    });

    it('logout invalidates the refresh token', async () => {
      const { cookie } = await loginUser(app, email, password);
      await http(app)
        .post('/api/auth/logout')
        .set('Cookie', cookie)
        .expect(204);
      await http(app)
        .post('/api/auth/refresh')
        .set('Cookie', cookie)
        .expect(401);
    });

    it('401 without a cookie or with a malformed one', async () => {
      await http(app).post('/api/auth/refresh').expect(401);
      await http(app)
        .post('/api/auth/refresh')
        .set('Cookie', 'skrynka_rt=nope')
        .expect(401);
    });
  });
});
