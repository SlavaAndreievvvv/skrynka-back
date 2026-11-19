import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Res,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import type { AuthUser } from '../../common/auth/auth-user.js';
import { CurrentUser } from '../../common/auth/current-user.decorator.js';
import {
  ACCOUNT_ROUTE,
  AUTH_THROTTLE,
  PASSWORD_ROUTE,
} from '../auth.constants.js';
import { ChangePasswordDto } from '../dto/change-password.dto.js';
import type { AccessTokenResponse } from '../dto/auth.responses.js';
import { RefreshCookie } from '../tokens/refresh-cookie.js';
import { PasswordChangeService } from './password-change.service.js';

/**
 * Protected (no @Public): needs a valid access token. It lives outside /auth
 * on purpose — the client refreshes an expired token on 401 for every route
 * except /auth/*.
 */
@Throttle(AUTH_THROTTLE)
@Controller(ACCOUNT_ROUTE)
export class PasswordChangeController {
  constructor(
    private readonly passwordChange: PasswordChangeService,
    private readonly cookie: RefreshCookie,
  ) {}

  @Post(PASSWORD_ROUTE)
  @HttpCode(HttpStatus.OK)
  async changePassword(
    @CurrentUser() user: AuthUser,
    @Body() dto: ChangePasswordDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AccessTokenResponse> {
    const tokens = await this.passwordChange.changePassword(user.id, dto);
    // Every other session has just ended; this one continues with the new pair.
    this.cookie.write(res, tokens.refreshToken, tokens.refreshExpiresAt);
    return { accessToken: tokens.accessToken };
  }
}
