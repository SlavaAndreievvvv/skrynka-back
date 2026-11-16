import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.validation.js';
import { UsersRepository } from '../users/users.repository.js';
import { DEFAULT_KDF_ITERATIONS } from './auth.constants.js';
import type { SessionTokens } from './auth.types.js';
import { AuthKeyHasher } from './auth-key-hasher.js';
import type { KdfParamsResponse } from './dto/auth.responses.js';
import type { LoginDto } from './dto/login.dto.js';
import type { RegisterDto } from './dto/register.dto.js';
import { fakeKdfSalt } from './fake-kdf.js';
import { TokenService } from './tokens/token.service.js';

/** Authentication use cases. Emails arrive already normalized by the DTOs. */
@Injectable()
export class AuthService {
  private readonly preloginSecret: string;

  constructor(
    private readonly users: UsersRepository,
    private readonly hasher: AuthKeyHasher,
    private readonly tokens: TokenService,
    config: ConfigService<Env, true>,
  ) {
    this.preloginSecret = config.get('PRELOGIN_SECRET', { infer: true });
  }

  /** Real KDF params for known emails, deterministic fake ones otherwise. */
  async getKdfParams(email: string): Promise<KdfParamsResponse> {
    const user = await this.users.findByEmail(email);
    if (user) {
      return { kdfSalt: user.kdfSalt, kdfIterations: user.kdfIterations };
    }
    return {
      kdfSalt: fakeKdfSalt(this.preloginSecret, email),
      kdfIterations: DEFAULT_KDF_ITERATIONS,
    };
  }

  async register(dto: RegisterDto): Promise<SessionTokens> {
    const user = await this.users.createIfEmailFree({
      email: dto.email,
      authHash: await this.hasher.hash(dto.authKey),
      kdfSalt: dto.kdfSalt,
      kdfIterations: dto.kdfIterations,
    });
    if (!user) throw new ConflictException('Email already registered');

    return this.tokens.issue(user);
  }

  async login(dto: LoginDto): Promise<SessionTokens> {
    const user = await this.users.findByEmail(dto.email);
    const valid = await this.hasher.verify(user?.authHash, dto.authKey);
    if (!user || !valid) throw new UnauthorizedException('Invalid credentials');

    await this.tokens.purgeExpired(user.id);
    return this.tokens.issue(user);
  }

  async refresh(refreshToken: string | undefined): Promise<SessionTokens> {
    const userId = await this.tokens.redeem(refreshToken);
    const user = userId ? await this.users.findById(userId) : undefined;
    if (!user) throw new UnauthorizedException();

    return this.tokens.issue(user);
  }

  logout(refreshToken: string | undefined): Promise<void> {
    return this.tokens.revoke(refreshToken);
  }
}
