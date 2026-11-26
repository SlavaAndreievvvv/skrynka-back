import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import {
  createTestApp,
  deleteTestUsers,
  getDb,
  http,
  testNamespace,
  type TestApp,
} from './helpers/app.js';
import { bearer } from './helpers/users.js';

const PATH = '/api/maintenance/purge';
const CRON_SECRET = 'c'.repeat(48);
const ns = testNamespace('maintenance');

describe('Maintenance: daily purge for Vercel Cron (e2e)', () => {
  let app: TestApp;
  let closedApp: TestApp;

  beforeAll(async () => {
    app = await createTestApp({ cronSecret: CRON_SECRET });
    closedApp = await createTestApp({ cronSecret: null });
  });

  afterAll(async () => {
    await deleteTestUsers(app, ns);
    await app.close();
    await closedApp.close();
  });

  it.each([
    ['no Authorization header', undefined],
    ['a wrong secret', `Bearer ${'x'.repeat(48)}`],
    ['an access-token-shaped header without the secret', 'Bearer abc.def.ghi'],
  ])('%s → 401', async (_case, authorization) => {
    const req = http(app).get(PATH);
    if (authorization) req.set('Authorization', authorization);
    await req.expect(401);
  });

  it('is closed when CRON_SECRET is not configured', async () => {
    await http(closedApp).get(PATH).set(bearer(CRON_SECRET)).expect(401);
  });

  it('deletes expired refresh tokens and rate-limit windows, keeps live ones', async () => {
    const db = getDb(app);
    const userId = randomUUID();
    await db.execute(sql`
      insert into users (id, email, auth_hash, kdf_salt, kdf_iterations)
      values (${userId}, ${`${ns}@example.test`}, 'hash', 'AAAAAAAAAAAAAAAAAAAAAA==', 600000)
    `);
    const [expiredToken, liveToken] = [randomUUID(), randomUUID()];
    await db.execute(sql`
      insert into refresh_tokens (user_id, token_hash, expires_at) values
        (${userId}, ${expiredToken}, now() - interval '1 day'),
        (${userId}, ${liveToken}, now() + interval '1 day')
    `);
    const [expiredKey, liveKey] = [
      `e2e-${randomUUID()}`,
      `e2e-${randomUUID()}`,
    ];
    await db.execute(sql`
      insert into rate_limits (key, hits, expires_at) values
        (${expiredKey}, 3, now() - interval '1 minute'),
        (${liveKey}, 3, now() + interval '1 minute')
    `);

    await http(app).get(PATH).set(bearer(CRON_SECRET)).expect(204);

    const { rows: tokens } = await db.execute(
      sql`select token_hash from refresh_tokens where user_id = ${userId}`,
    );
    expect(tokens.map(({ token_hash }) => token_hash)).toEqual([liveToken]);
    const { rows: windows } = await db.execute(
      sql`select key from rate_limits where key in (${expiredKey}, ${liveKey})`,
    );
    expect(windows.map(({ key }) => key)).toEqual([liveKey]);
    await db.execute(sql`delete from rate_limits where key = ${liveKey}`);
  });
});
