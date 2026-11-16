import { Injectable } from '@nestjs/common';
import type { CookieOptions, Request, Response } from 'express';
import { API_PREFIX } from '../../app.constants.js';
import { AppConfigService } from '../../config/app-config.service.js';
import { AUTH_ROUTE, REFRESH_COOKIE_NAME } from '../auth.constants.js';

/** The httpOnly refresh-token cookie, scoped to the auth routes only. */
@Injectable()
export class RefreshCookie {
  private readonly options: CookieOptions;

  constructor(appConfig: AppConfigService) {
    this.options = {
      httpOnly: true,
      sameSite: 'strict',
      path: `/${API_PREFIX}/${AUTH_ROUTE}`,
      secure: appConfig.cookieSecure,
    };
  }

  /** Boundary helper: cookies are untrusted input. */
  read(req: Request): string | undefined {
    const refreshToken: unknown = req.cookies?.[REFRESH_COOKIE_NAME];
    return typeof refreshToken === 'string' ? refreshToken : undefined;
  }

  write(res: Response, token: string, expires: Date): void {
    res.cookie(REFRESH_COOKIE_NAME, token, { ...this.options, expires });
  }

  clear(res: Response): void {
    res.clearCookie(REFRESH_COOKIE_NAME, this.options);
  }
}
