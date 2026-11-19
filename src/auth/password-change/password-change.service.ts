import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { UsersRepository } from '../../users/users.repository.js';
import type { ChangePasswordInput, SessionTokens } from '../auth.types.js';
import { AuthKeyHasher } from '../credentials/auth-key-hasher.js';
import { TokenService } from '../tokens/token.service.js';
import { PasswordChangeRepository } from './password-change.repository.js';

/**
 * Master-password change. The browser already re-encrypted every entry with
 * the new key; the server checks the current authKey and swaps everything in
 * one transaction, ending all other sessions.
 */
@Injectable()
export class PasswordChangeService {
  constructor(
    private readonly users: UsersRepository,
    private readonly hasher: AuthKeyHasher,
    private readonly passwordChanges: PasswordChangeRepository,
    private readonly tokens: TokenService,
  ) {}

  async changePassword(
    userId: string,
    input: ChangePasswordInput,
  ): Promise<SessionTokens> {
    const user = await this.users.findById(userId);
    if (!user) throw new UnauthorizedException();

    // 403, not 401: the access token is fine, and a 401 would make the client
    // refresh and retry instead of saying "wrong current password".
    const isCurrentKeyValid = await this.hasher.verify(
      user.authHash,
      input.currentAuthKey,
    );
    if (!isCurrentKeyValid) {
      throw new ForbiddenException('Invalid current password');
    }

    const updatedUser = await this.passwordChanges.replaceCredentials({
      userId,
      expectedVersion: user.credentialsVersion,
      authHash: await this.hasher.hash(input.newAuthKey),
      kdfSalt: input.newKdfSalt,
      kdfIterations: input.newKdfIterations,
      entries: input.entries,
    });
    if (!updatedUser) throw new ConflictException('Vault changed meanwhile');

    return this.tokens.issue(updatedUser);
  }
}
