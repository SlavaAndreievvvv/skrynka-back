import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { RateLimitsRepository } from '../src/rate-limits/rate-limits.repository.js';
import { createTestApp, getDb, http, type TestApp } from './helpers/app.js';

const PRELOGIN = '/api/auth/prelogin';
const MINUTE_MS = 60_000;
const SHA256_HEX = /^[0-9a-f]{64}$/;

/** A documentation-range IP unique to this run, so counters of earlier runs never interfere. */
const randomClientIp = () =>
  `203.0.113.${Math.floor(Math.random() * 254) + 1}, 198.51.100.${Date.now() % 254}`;

describe('Rate limiting shared through PostgreSQL (e2e)', () => {
  let first: TestApp;
  let second: TestApp;

  // Two instances = two serverless functions; behind Vercel the client IP comes from X-Forwarded-For.
  beforeAll(async () => {
    const overrides = { throttleStore: 'postgres', trustProxy: true } as const;
    first = await createTestApp(overrides);
    second = await createTestApp(overrides);
  });

  afterAll(async () => {
    await first.close();
    await second.close();
  });

  it('instances share one counter: the 11th prelogin across both → 429', async () => {
    const clientIp = randomClientIp();
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) {
      const app = i % 2 === 0 ? first : second;
      const res = await http(app)
        .post(PRELOGIN)
        .set('X-Forwarded-For', clientIp)
        .send({ email: 'shared-limit@example.test' });
      statuses.push(res.status);
    }
    expect(statuses.slice(0, 10)).toEqual(Array(10).fill(200));
    expect(statuses[10]).toBe(429);
  });

  it('another client IP has its own counter', async () => {
    await http(first)
      .post(PRELOGIN)
      .set('X-Forwarded-For', randomClientIp())
      .send({ email: 'shared-limit@example.test' })
      .expect(200);
  });

  // Keys written by the throttler (tests below insert their own `e2e-…` keys).
  it('stores hashed keys only, never a client IP', async () => {
    const { rows } = await getDb(first).execute(
      sql`select key from rate_limits where key not like 'e2e-%'`,
    );
    expect(rows.length).toBeGreaterThan(0);
    for (const { key } of rows) expect(String(key)).toMatch(SHA256_HEX);
  });

  it('counts hits atomically and starts over once the window has ended', async () => {
    const rateLimits = first.get(RateLimitsRepository, { strict: false });
    const key = `e2e-${randomUUID()}`;
    const hits = await Promise.all(
      Array.from({ length: 5 }, () => rateLimits.hit(key, MINUTE_MS)),
    );
    expect(hits.map((window) => window.hits).sort((a, b) => a - b)).toEqual([
      1, 2, 3, 4, 5,
    ]);
    expect(hits[0].secondsLeft).toBeGreaterThan(0);

    await getDb(first).execute(
      sql`update rate_limits set expires_at = now() - interval '1 second' where key = ${key}`,
    );
    await expect(rateLimits.hit(key, MINUTE_MS)).resolves.toMatchObject({
      hits: 1,
    });
    await getDb(first).execute(sql`delete from rate_limits where key = ${key}`);
  });
});
