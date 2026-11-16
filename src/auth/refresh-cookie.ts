import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CookieOptions, Request, Response } from 'express';
import { API_PREFIX } from '../app.constants.js';
import type { Env } from '../config/env.validation.js';
import { AUTH_ROUTE, REFRESH_COOKIE_NAME } from './auth.constants.js';

/** The httpOnly refresh-token cookie, scoped to the auth routes only. */
@Injectable()
export class RefreshCookie {
  private readonly options: CookieOptions;

  constructor(config: ConfigService<Env, true>) {
    this.options = {
      httpOnly: true,
      sameSite: 'strict',
      path: `/${API_PREFIX}/${AUTH_ROUTE}`,
      secure: config.get('COOKIE_SECURE', { infer: true }),
    };
  }

  read(req: Request): string | undefined {
    const value: unknown = req.cookies?.[REFRESH_COOKIE_NAME];
    return typeof value === 'string' ? value : undefined;
  }

  write(res: Response, token: string, expires: Date): void {
    res.cookie(REFRESH_COOKIE_NAME, token, { ...this.options, expires });
  }

  clear(res: Response): void {
    res.clearCookie(REFRESH_COOKIE_NAME, this.options);
  }
}
