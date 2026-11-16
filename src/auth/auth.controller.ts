import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../common/auth/public.decorator.js';
import type { Request, Response } from 'express';
import {
  AUTH_ROUTE,
  AUTH_THROTTLE,
  REFRESH_THROTTLE,
} from './auth.constants.js';
import { AuthService } from './auth.service.js';
import type { SessionTokens } from './auth.types.js';
import type {
  AccessTokenResponse,
  KdfParamsResponse,
} from './dto/auth.responses.js';
import { LoginDto } from './dto/login.dto.js';
import { PreloginDto } from './dto/prelogin.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { RefreshCookie } from './tokens/refresh-cookie.js';

@Public()
@Throttle(AUTH_THROTTLE)
@Controller(AUTH_ROUTE)
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly cookie: RefreshCookie,
  ) {}

  @Post('prelogin')
  @HttpCode(HttpStatus.OK)
  prelogin(@Body() dto: PreloginDto): Promise<KdfParamsResponse> {
    return this.auth.getKdfParams(dto.email);
  }

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AccessTokenResponse> {
    return this.startSession(res, await this.auth.register(dto));
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AccessTokenResponse> {
    return this.startSession(res, await this.auth.login(dto));
  }

  @Throttle(REFRESH_THROTTLE)
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AccessTokenResponse> {
    try {
      return this.startSession(
        res,
        await this.auth.refresh(this.cookie.read(req)),
      );
    } catch (err) {
      this.cookie.clear(res);
      throw err;
    }
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.auth.logout(this.cookie.read(req));
    this.cookie.clear(res);
  }

  /** Refresh token goes to the httpOnly cookie; only the access token is in the body. */
  private startSession(
    res: Response,
    tokens: SessionTokens,
  ): AccessTokenResponse {
    this.cookie.write(res, tokens.refreshToken, tokens.refreshExpiresAt);
    return { accessToken: tokens.accessToken };
  }
}
