import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes } from 'node:crypto';
import { buildBase64UrlPattern } from '../../common/validation/base64.js';
import { AppConfigService } from '../../config/app-config.service.js';
import { REFRESH_TOKEN_BYTES } from '../auth.constants.js';
import type {
  AccessTokenPayload,
  SessionTokens,
  TokenSubject,
} from '../auth.types.js';
import { RefreshTokensRepository } from './refresh-tokens.repository.js';

const REFRESH_TOKEN_PATTERN = buildBase64UrlPattern(REFRESH_TOKEN_BYTES);

/** Only the SHA-256 of a refresh token is ever stored. */
export function hashRefreshToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/** Issues access/refresh token pairs and manages refresh-token lifecycle. */
@Injectable()
export class TokenService {
  constructor(
    private readonly jwt: JwtService,
    private readonly refreshTokens: RefreshTokensRepository,
    private readonly appConfig: AppConfigService,
  ) {}

  async issue(user: TokenSubject): Promise<SessionTokens> {
    const payload: AccessTokenPayload = {
      sub: user.id,
      email: user.email,
      ver: user.credentialsVersion,
    };
    const accessToken = await this.jwt.signAsync(payload);

    const refreshToken = randomBytes(REFRESH_TOKEN_BYTES).toString('base64url');
    const refreshExpiresAt = new Date(
      Date.now() + this.appConfig.refreshTokenTtlMs,
    );
    await this.refreshTokens.create({
      userId: user.id,
      tokenHash: hashRefreshToken(refreshToken),
      expiresAt: refreshExpiresAt,
    });

    return { accessToken, refreshToken, refreshExpiresAt };
  }

  /**
   * Single-use redemption (rotation): the token is deleted whether or not it is valid.
   * Returns the owner's id, or `null` if the token is malformed, unknown or expired.
   */
  async redeem(refreshToken: string | undefined): Promise<string | null> {
    if (!this.isWellFormed(refreshToken)) return null;
    const consumed = await this.refreshTokens.consume(
      hashRefreshToken(refreshToken),
    );
    if (!consumed || consumed.expiresAt.getTime() <= Date.now()) return null;
    return consumed.userId;
  }

  async revoke(refreshToken: string | undefined): Promise<void> {
    if (!this.isWellFormed(refreshToken)) return;
    await this.refreshTokens.deleteByHash(hashRefreshToken(refreshToken));
  }

  async purgeExpired(userId: string): Promise<void> {
    await this.refreshTokens.deleteExpired(userId, new Date());
  }

  async purgeAllExpired(): Promise<void> {
    await this.refreshTokens.deleteAllExpired(new Date());
  }

  private isWellFormed(token: string | undefined): token is string {
    return token !== undefined && REFRESH_TOKEN_PATTERN.test(token);
  }
}
