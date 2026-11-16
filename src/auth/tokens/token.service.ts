import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes } from 'node:crypto';
import { DAY_MS } from '../../common/time.js';
import { base64UrlPattern } from '../../common/validation/base64.js';
import type { Env } from '../../config/env.validation.js';
import { REFRESH_TOKEN_BYTES } from '../auth.constants.js';
import type {
  AccessTokenPayload,
  AuthUser,
  SessionTokens,
} from '../auth.types.js';
import { RefreshTokensRepository } from './refresh-tokens.repository.js';

const REFRESH_TOKEN_PATTERN = base64UrlPattern(REFRESH_TOKEN_BYTES);

/** Only the SHA-256 of a refresh token is ever stored. */
export function hashRefreshToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/** Issues access/refresh token pairs and manages refresh-token lifecycle. */
@Injectable()
export class TokenService {
  private readonly refreshTtlMs: number;

  constructor(
    private readonly jwt: JwtService,
    private readonly refreshTokens: RefreshTokensRepository,
    config: ConfigService<Env, true>,
  ) {
    this.refreshTtlMs =
      config.get('REFRESH_TOKEN_TTL_DAYS', { infer: true }) * DAY_MS;
  }

  async issue(user: AuthUser): Promise<SessionTokens> {
    const payload: AccessTokenPayload = { sub: user.id, email: user.email };
    const accessToken = await this.jwt.signAsync(payload);

    const refreshToken = randomBytes(REFRESH_TOKEN_BYTES).toString('base64url');
    const refreshExpiresAt = new Date(Date.now() + this.refreshTtlMs);
    await this.refreshTokens.create({
      userId: user.id,
      tokenHash: hashRefreshToken(refreshToken),
      expiresAt: refreshExpiresAt,
    });

    return { accessToken, refreshToken, refreshExpiresAt };
  }

  /**
   * Single-use redemption (rotation): the token is deleted whether or not it is valid.
   * Returns the owner's id, or `undefined` if the token is malformed, unknown or expired.
   */
  async redeem(refreshToken: string | undefined): Promise<string | undefined> {
    if (!this.isWellFormed(refreshToken)) return undefined;
    const consumed = await this.refreshTokens.consume(
      hashRefreshToken(refreshToken),
    );
    if (!consumed || consumed.expiresAt.getTime() <= Date.now()) {
      return undefined;
    }
    return consumed.userId;
  }

  async revoke(refreshToken: string | undefined): Promise<void> {
    if (!this.isWellFormed(refreshToken)) return;
    await this.refreshTokens.deleteByHash(hashRefreshToken(refreshToken));
  }

  async purgeExpired(userId: string): Promise<void> {
    await this.refreshTokens.deleteExpired(userId, new Date());
  }

  private isWellFormed(token: string | undefined): token is string {
    return token !== undefined && REFRESH_TOKEN_PATTERN.test(token);
  }
}
