import type { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes } from 'node:crypto';
import type { Env } from '../../config/env.validation.js';
import type { RefreshTokensRepository } from './refresh-tokens.repository.js';
import { hashRefreshToken, TokenService } from './token.service.js';

const DAY = 86_400_000;
const NOW = new Date('2026-01-01T00:00:00Z');
const user = { id: '0b8f3e8c-6a39-4c55-9a0e-7f5f3a9a1c11', email: 'a@b.co' };
const wellFormedToken = () => randomBytes(32).toString('base64url');

function setup() {
  const repo = {
    create: vi.fn().mockResolvedValue(undefined),
    consume: vi.fn(),
    deleteByHash: vi.fn().mockResolvedValue(undefined),
    deleteExpired: vi.fn().mockResolvedValue(undefined),
  };
  const jwt = new JwtService({
    secret: 'j'.repeat(48),
    signOptions: { algorithm: 'HS256', expiresIn: 900 },
    verifyOptions: { algorithms: ['HS256'] },
  });
  const config = { get: () => 30 } as unknown as ConfigService<Env, true>;
  const service = new TokenService(
    jwt,
    repo as unknown as RefreshTokensRepository,
    config,
  );
  return { service, repo, jwt };
}

describe('TokenService', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('issue', () => {
    it('signs an access token with sub and email', async () => {
      const { service, jwt } = setup();
      const { accessToken } = await service.issue(user);
      const claims = await jwt.verifyAsync(accessToken);
      expect(claims).toMatchObject({ sub: user.id, email: user.email });
      expect(claims.exp - claims.iat).toBe(900);
    });

    it('stores only the sha256 of a 32-byte base64url refresh token, valid for 30 days', async () => {
      const { service, repo } = setup();
      const { refreshToken, refreshExpiresAt } = await service.issue(user);

      expect(refreshToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(refreshExpiresAt).toEqual(new Date(NOW.getTime() + 30 * DAY));
      expect(repo.create).toHaveBeenCalledWith({
        userId: user.id,
        tokenHash: createHash('sha256').update(refreshToken).digest('hex'),
        expiresAt: refreshExpiresAt,
      });
      expect(JSON.stringify(repo.create.mock.calls)).not.toContain(
        refreshToken,
      );
    });

    it('issues a different refresh token every time', async () => {
      const { service } = setup();
      const [a, b] = await Promise.all([
        service.issue(user),
        service.issue(user),
      ]);
      expect(a.refreshToken).not.toBe(b.refreshToken);
    });
  });

  describe('redeem', () => {
    it.each([undefined, '', 'short', 'A'.repeat(43) + '=', '+'.repeat(43)])(
      'returns undefined for malformed %j without touching storage',
      async (token) => {
        const { service, repo } = setup();
        await expect(service.redeem(token)).resolves.toBeUndefined();
        expect(repo.consume).not.toHaveBeenCalled();
      },
    );

    it('consumes by hash and returns the owner of a live token', async () => {
      const { service, repo } = setup();
      const token = wellFormedToken();
      repo.consume.mockResolvedValue({
        userId: user.id,
        expiresAt: new Date(NOW.getTime() + DAY),
      });

      await expect(service.redeem(token)).resolves.toBe(user.id);
      expect(repo.consume).toHaveBeenCalledWith(hashRefreshToken(token));
    });

    it('returns undefined for an unknown (already used) token', async () => {
      const { service, repo } = setup();
      repo.consume.mockResolvedValue(undefined);
      await expect(service.redeem(wellFormedToken())).resolves.toBeUndefined();
    });

    it('returns undefined for an expired token (which is still consumed)', async () => {
      const { service, repo } = setup();
      repo.consume.mockResolvedValue({ userId: user.id, expiresAt: NOW });
      await expect(service.redeem(wellFormedToken())).resolves.toBeUndefined();
      expect(repo.consume).toHaveBeenCalledOnce();
    });
  });

  describe('revoke / purgeExpired', () => {
    it('revokes a well-formed token by hash and ignores malformed ones', async () => {
      const { service, repo } = setup();
      const token = wellFormedToken();
      await service.revoke(token);
      await service.revoke('garbage');
      await service.revoke(undefined);
      expect(repo.deleteByHash).toHaveBeenCalledExactlyOnceWith(
        hashRefreshToken(token),
      );
    });

    it('purges the user’s expired tokens as of now', async () => {
      const { service, repo } = setup();
      await service.purgeExpired(user.id);
      expect(repo.deleteExpired).toHaveBeenCalledWith(user.id, NOW);
    });
  });
});
