import { ConflictException, UnauthorizedException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.validation.js';
import type { User } from '../db/schema.js';
import type { UsersRepository } from '../users/users.repository.js';
import type { AuthKeyHasher } from './auth-key-hasher.js';
import { DEFAULT_KDF_ITERATIONS } from './auth.constants.js';
import { AuthService } from './auth.service.js';
import { fakeKdfSalt } from './fake-kdf.js';
import type { TokenService } from './tokens/token.service.js';

const SECRET = 'p'.repeat(48);
const AUTH_KEY = 'A'.repeat(43) + '=';
const tokens = {
  accessToken: 'at',
  refreshToken: 'rt',
  refreshExpiresAt: new Date(),
};

const user: User = {
  id: '0b8f3e8c-6a39-4c55-9a0e-7f5f3a9a1c11',
  email: 'a@b.co',
  authHash: '$argon2id$stored',
  kdfSalt: 'c2FsdHNhbHRzYWx0c2FsdA==',
  kdfIterations: 700_000,
  createdAt: new Date(),
};

function setup() {
  const users = {
    findByEmail: vi.fn().mockResolvedValue(undefined),
    findById: vi.fn().mockResolvedValue(undefined),
    createIfEmailFree: vi.fn(),
  };
  const hasher = {
    hash: vi.fn().mockResolvedValue('$argon2id$new'),
    verify: vi.fn().mockResolvedValue(false),
  };
  const tokenService = {
    issue: vi.fn().mockResolvedValue(tokens),
    redeem: vi.fn().mockResolvedValue(undefined),
    revoke: vi.fn().mockResolvedValue(undefined),
    purgeExpired: vi.fn().mockResolvedValue(undefined),
  };
  const config = { get: () => SECRET } as unknown as ConfigService<Env, true>;
  const service = new AuthService(
    users as unknown as UsersRepository,
    hasher as unknown as AuthKeyHasher,
    tokenService as unknown as TokenService,
    config,
  );
  return { service, users, hasher, tokens: tokenService };
}

describe('AuthService', () => {
  describe('getKdfParams', () => {
    it('returns stored params for a known email', async () => {
      const { service, users } = setup();
      users.findByEmail.mockResolvedValue(user);
      await expect(service.getKdfParams(user.email)).resolves.toEqual({
        kdfSalt: user.kdfSalt,
        kdfIterations: user.kdfIterations,
      });
    });

    it('returns the deterministic fake params for an unknown email', async () => {
      const { service } = setup();
      await expect(service.getKdfParams('ghost@b.co')).resolves.toEqual({
        kdfSalt: fakeKdfSalt(SECRET, 'ghost@b.co'),
        kdfIterations: DEFAULT_KDF_ITERATIONS,
      });
    });
  });

  describe('register', () => {
    const dto = {
      email: 'new@b.co',
      authKey: AUTH_KEY,
      kdfSalt: user.kdfSalt,
      kdfIterations: 600_000,
    };

    it('stores the argon2 hash (not the authKey) and starts a session', async () => {
      const { service, users, tokens: t } = setup();
      users.createIfEmailFree.mockResolvedValue({ ...user, email: dto.email });

      await expect(service.register(dto)).resolves.toBe(tokens);
      expect(users.createIfEmailFree).toHaveBeenCalledWith({
        email: dto.email,
        authHash: '$argon2id$new',
        kdfSalt: dto.kdfSalt,
        kdfIterations: dto.kdfIterations,
      });
      expect(t.issue).toHaveBeenCalledWith(
        expect.objectContaining({ email: dto.email }),
      );
    });

    it('throws 409 when the email is taken', async () => {
      const { service, users, tokens: t } = setup();
      users.createIfEmailFree.mockResolvedValue(undefined);
      await expect(service.register(dto)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(t.issue).not.toHaveBeenCalled();
    });
  });

  describe('login', () => {
    const dto = { email: user.email, authKey: AUTH_KEY };

    it('purges expired tokens and starts a session for valid credentials', async () => {
      const { service, users, hasher, tokens: t } = setup();
      users.findByEmail.mockResolvedValue(user);
      hasher.verify.mockResolvedValue(true);

      await expect(service.login(dto)).resolves.toBe(tokens);
      expect(hasher.verify).toHaveBeenCalledWith(user.authHash, AUTH_KEY);
      expect(t.purgeExpired).toHaveBeenCalledWith(user.id);
      expect(t.issue).toHaveBeenCalledWith(user);
    });

    it('throws 401 for a wrong key', async () => {
      const { service, users, tokens: t } = setup();
      users.findByEmail.mockResolvedValue(user);
      await expect(service.login(dto)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(t.issue).not.toHaveBeenCalled();
    });

    it('throws 401 for an unknown email but still runs the hasher (uniform timing)', async () => {
      const { service, hasher, tokens: t } = setup();
      await expect(service.login(dto)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(hasher.verify).toHaveBeenCalledWith(undefined, AUTH_KEY);
      expect(t.issue).not.toHaveBeenCalled();
    });
  });

  describe('refresh', () => {
    it('starts a new session for the token owner', async () => {
      const { service, users, tokens: t } = setup();
      t.redeem.mockResolvedValue(user.id);
      users.findById.mockResolvedValue(user);
      await expect(service.refresh('rt')).resolves.toBe(tokens);
      expect(t.issue).toHaveBeenCalledWith(user);
    });

    it('throws 401 for an invalid token', async () => {
      const { service, users } = setup();
      await expect(service.refresh('rt')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(users.findById).not.toHaveBeenCalled();
    });

    it('throws 401 if the owner no longer exists', async () => {
      const { service, tokens: t } = setup();
      t.redeem.mockResolvedValue(user.id);
      await expect(service.refresh('rt')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });
  });

  it('logout revokes the refresh token', async () => {
    const { service, tokens: t } = setup();
    await service.logout('rt');
    expect(t.revoke).toHaveBeenCalledWith('rt');
  });
});
