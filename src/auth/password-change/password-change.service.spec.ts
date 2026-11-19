import {
  ConflictException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import type { User } from '../../db/schema.js';
import type { UsersRepository } from '../../users/users.repository.js';
import type { ChangePasswordInput } from '../auth.types.js';
import type { AuthKeyHasher } from '../credentials/auth-key-hasher.js';
import type { TokenService } from '../tokens/token.service.js';
import type { PasswordChangeRepository } from './password-change.repository.js';
import { PasswordChangeService } from './password-change.service.js';

const user: User = {
  id: '0b8f3e8c-6a39-4c55-9a0e-7f5f3a9a1c11',
  email: 'a@b.co',
  authHash: '$argon2id$current',
  kdfSalt: 'b2xkc2FsdG9sZHNhbHRvbA==',
  kdfIterations: 600_000,
  credentialsVersion: 4,
  createdAt: new Date(),
};
const updatedUser: User = {
  ...user,
  authHash: '$argon2id$new',
  credentialsVersion: 5,
};
const tokens = {
  accessToken: 'at',
  refreshToken: 'rt',
  refreshExpiresAt: new Date(),
};

const input: ChangePasswordInput = {
  currentAuthKey: 'C'.repeat(43) + '=',
  newAuthKey: 'N'.repeat(43) + '=',
  newKdfSalt: 'bmV3c2FsdG5ld3NhbHRuZQ==',
  newKdfIterations: 600_000,
  entries: [{ id: 'entry-1', iv: 'iv', ciphertext: 'ct' }],
};

function setup() {
  const users = { findById: vi.fn().mockResolvedValue(user) };
  const hasher = {
    hash: vi.fn().mockResolvedValue('$argon2id$new'),
    verify: vi.fn().mockResolvedValue(true),
  };
  const passwordChanges = {
    replaceCredentials: vi.fn().mockResolvedValue(updatedUser),
  };
  const tokenService = { issue: vi.fn().mockResolvedValue(tokens) };
  const service = new PasswordChangeService(
    users as unknown as UsersRepository,
    hasher as unknown as AuthKeyHasher,
    passwordChanges as unknown as PasswordChangeRepository,
    tokenService as unknown as TokenService,
  );
  return { service, users, hasher, passwordChanges, tokenService };
}

describe('PasswordChangeService', () => {
  it('verifies the current authKey, swaps everything at the verified version and issues new tokens', async () => {
    const { service, hasher, passwordChanges, tokenService } = setup();
    await expect(service.changePassword(user.id, input)).resolves.toBe(tokens);

    expect(hasher.verify).toHaveBeenCalledWith(
      user.authHash,
      input.currentAuthKey,
    );
    expect(hasher.hash).toHaveBeenCalledWith(input.newAuthKey);
    expect(passwordChanges.replaceCredentials).toHaveBeenCalledWith({
      userId: user.id,
      expectedVersion: user.credentialsVersion,
      authHash: '$argon2id$new',
      kdfSalt: input.newKdfSalt,
      kdfIterations: input.newKdfIterations,
      entries: input.entries,
    });
    expect(tokenService.issue).toHaveBeenCalledWith(updatedUser);
  });

  it('a wrong current password → 403 (not 401) and nothing changes', async () => {
    const { service, hasher, passwordChanges } = setup();
    hasher.verify.mockResolvedValue(false);
    await expect(service.changePassword(user.id, input)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(passwordChanges.replaceCredentials).not.toHaveBeenCalled();
  });

  it('a vault that changed meanwhile → 409 and no tokens', async () => {
    const { service, passwordChanges, tokenService } = setup();
    passwordChanges.replaceCredentials.mockResolvedValue(null);
    await expect(service.changePassword(user.id, input)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(tokenService.issue).not.toHaveBeenCalled();
  });

  it('a user that no longer exists → 401', async () => {
    const { service, users } = setup();
    users.findById.mockResolvedValue(null);
    await expect(service.changePassword(user.id, input)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
