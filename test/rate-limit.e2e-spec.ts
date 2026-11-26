import { createTestApp, http, type TestApp } from './helpers/app.js';

async function statusesOf(
  times: number,
  send: () => PromiseLike<{ status: number }>,
) {
  const statuses: number[] = [];
  for (let i = 0; i < times; i++) statuses.push((await send()).status);
  return statuses;
}

describe('Rate limiting (e2e)', () => {
  let app: TestApp;

  // A dedicated app instance → a fresh in-memory throttler store.
  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('/auth/prelogin: 10 per minute, the 11th → 429', async () => {
    const statuses = await statusesOf(11, () =>
      http(app)
        .post('/api/auth/prelogin')
        .send({ email: 'rate-limit@example.test' }),
    );
    expect(statuses.slice(0, 10)).toEqual(Array(10).fill(200));
    expect(statuses[10]).toBe(429);
  });

  it('without TRUST_PROXY a forged X-Forwarded-For does not escape the limit', async () => {
    await http(app)
      .post('/api/auth/prelogin')
      .set('X-Forwarded-For', '203.0.113.7')
      .send({ email: 'rate-limit@example.test' })
      .expect(429);
  });

  it('/auth/refresh: 30 per minute, the 31st → 429', async () => {
    const statuses = await statusesOf(31, () =>
      http(app).post('/api/auth/refresh'),
    );
    expect(statuses.slice(0, 30)).toEqual(Array(30).fill(401));
    expect(statuses[30]).toBe(429);
  });

  it('limits are per endpoint: /auth/login still answers', async () => {
    await http(app)
      .post('/api/auth/login')
      .send({ email: 'rate-limit@example.test', authKey: 'A'.repeat(43) + '=' })
      .expect(401);
  });
});
