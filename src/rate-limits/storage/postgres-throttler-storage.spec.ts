import type { RateLimitsRepository } from '../rate-limits.repository.js';
import { PostgresThrottlerStorage } from './postgres-throttler-storage.js';

const MINUTE_MS = 60_000;

function setup(hits: number, secondsLeft = 42) {
  const hit = vi.fn().mockResolvedValue({ hits, secondsLeft });
  const deleteExpired = vi.fn().mockResolvedValue(undefined);
  const repository = { hit, deleteExpired } as Pick<
    RateLimitsRepository,
    'hit' | 'deleteExpired'
  >;
  return {
    storage: new PostgresThrottlerStorage(repository as RateLimitsRepository),
    hit,
    deleteExpired,
  };
}

describe('PostgresThrottlerStorage', () => {
  it('counts the hit in a window as long as the throttler ttl', async () => {
    const { storage, hit } = setup(1);
    await storage.increment('key-hash', MINUTE_MS, 10);
    expect(hit).toHaveBeenCalledWith('key-hash', MINUTE_MS);
  });

  it('lets the request through up to the limit', async () => {
    const { storage } = setup(10);
    await expect(storage.increment('k', MINUTE_MS, 10)).resolves.toEqual({
      totalHits: 10,
      timeToExpire: 42,
      isBlocked: false,
      timeToBlockExpire: 0,
    });
  });

  it('blocks above the limit until the window ends', async () => {
    const { storage } = setup(11, 17);
    await expect(storage.increment('k', MINUTE_MS, 10)).resolves.toEqual({
      totalHits: 11,
      timeToExpire: 17,
      isBlocked: true,
      timeToBlockExpire: 17,
    });
  });

  it('purges finished windows', async () => {
    const { storage, deleteExpired } = setup(0);
    await storage.purgeExpired();
    expect(deleteExpired).toHaveBeenCalledWith(expect.any(Date));
  });
});
