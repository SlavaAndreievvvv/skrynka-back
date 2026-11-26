import { randomUUID } from 'node:crypto';
import { createTestApp, http, type TestApp } from './helpers/app.js';

/**
 * Secure by default: the JwtAuthGuard is global, so every route outside
 * /auth/* must reject requests without a valid access token.
 */
describe('Access control (e2e)', () => {
  let app: TestApp;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  const entryId = randomUUID();
  const payload = { iv: 'AAAAAAAAAAAAAAAA', ciphertext: 'AAAA' };

  it.each([
    ['GET', '/api/entries'],
    ['POST', '/api/entries'],
    ['PATCH', `/api/entries/${entryId}`],
    ['DELETE', `/api/entries/${entryId}`],
    ['POST', '/api/entries/import'],
    ['POST', '/api/account/password'],
    ['GET', '/api/maintenance/purge'],
  ])('%s %s without a token → 401', async (method, path) => {
    const res = await http(app)
      [method.toLowerCase() as 'get' | 'post' | 'patch' | 'delete'](path)
      .send(method === 'GET' || method === 'DELETE' ? undefined : payload);
    expect(res.status).toBe(401);
  });

  it('/auth/* is public', async () => {
    await http(app)
      .post('/api/auth/prelogin')
      .send({ email: 'public@example.test' })
      .expect(200);
    await http(app).post('/api/auth/logout').expect(204);
  });

  it('no response may be cached (they carry ciphertext and tokens)', async () => {
    const answers = [
      await http(app)
        .post('/api/auth/prelogin')
        .send({ email: 'public@example.test' }),
      await http(app).get('/api/entries'),
      await http(app).get('/api/no-such-route'),
    ];
    for (const res of answers)
      expect(res.headers['cache-control']).toBe('no-store');
  });

  it('a malformed JSON body still yields 400 (global filter keeps Nest replies)', async () => {
    const res = await http(app)
      .post('/api/auth/prelogin')
      .set('Content-Type', 'application/json')
      .send('{"email": ');
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ statusCode: 400 });
  });
});
