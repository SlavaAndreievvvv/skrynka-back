import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { AppConfigService } from '../config/app-config.service.js';
import { UsersRepository } from '../users/users.repository.js';
import { DEFAULT_KDF_ITERATIONS } from './auth.constants.js';
import type {
  KdfParams,
  LoginInput,
  RegisterInput,
  SessionTokens,
} from './auth.types.js';
import { AuthKeyHasher } from './credentials/auth-key-hasher.js';
import { buildFakeKdfSalt } from './credentials/fake-kdf.js';
import { TokenService } from './tokens/token.service.js';

/** Authentication use cases. Emails arrive already normalized by the DTOs. */
@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersRepository,
    private readonly hasher: AuthKeyHasher,
    private readonly tokens: TokenService,
    private readonly appConfig: AppConfigService,
  ) {}

  /** Real KDF params for known emails, deterministic fake ones otherwise. */
  async getKdfParams(email: string): Promise<KdfParams> {
    const user = await this.users.findByEmail(email);
    if (user) {
      return { kdfSalt: user.kdfSalt, kdfIterations: user.kdfIterations };
    }
    return {
      kdfSalt: buildFakeKdfSalt(this.appConfig.preloginSecret, email),
      kdfIterations: DEFAULT_KDF_ITERATIONS,
    };
  }

  async register(input: RegisterInput): Promise<SessionTokens> {
    const user = await this.users.createIfEmailFree({
      email: input.email,
      authHash: await this.hasher.hash(input.authKey),
      kdfSalt: input.kdfSalt,
      kdfIterations: input.kdfIterations,
    });
    if (!user) throw new ConflictException('Email already registered');

    return this.tokens.issue(user);
  }

  async login(input: LoginInput): Promise<SessionTokens> {
    const user = await this.users.findByEmail(input.email);
    // Verify even for unknown emails (dummy hash) so timing does not leak existence.
    const storedHash = user ? user.authHash : null;
    const isAuthKeyValid = await this.hasher.verify(storedHash, input.authKey);
    if (!user || !isAuthKeyValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    await this.tokens.purgeExpired(user.id);
    return this.tokens.issue(user);
  }

  async refresh(refreshToken: string | undefined): Promise<SessionTokens> {
    const userId = await this.tokens.redeem(refreshToken);
    const user = userId ? await this.users.findById(userId) : null;
    if (!user) throw new UnauthorizedException();

    return this.tokens.issue(user);
  }

  logout(refreshToken: string | undefined): Promise<void> {
    return this.tokens.revoke(refreshToken);
  }
}
