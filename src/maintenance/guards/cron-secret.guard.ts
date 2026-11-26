import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { createHash, timingSafeEqual } from 'node:crypto';
import { extractBearerToken } from '../../auth/guards/jwt-auth.guard.js';
import { AppConfigService } from '../../config/app-config.service.js';

const digest = (secret: string) => createHash('sha256').update(secret).digest();

/** Equal-length digests: the comparison takes the same time whatever was sent. */
export function isCronSecretValid(
  expected: string | null,
  provided: string | undefined,
): boolean {
  if (expected === null || provided === undefined) return false;
  return timingSafeEqual(digest(expected), digest(provided));
}

/** Vercel Cron sends `Authorization: Bearer <CRON_SECRET>`; without the variable the route is closed. */
@Injectable()
export class CronSecretGuard implements CanActivate {
  constructor(private readonly appConfig: AppConfigService) {}

  canActivate(ctx: ExecutionContext): boolean {
    const req = ctx.switchToHttp().getRequest<Request>();
    const provided = extractBearerToken(req.headers.authorization);
    if (!isCronSecretValid(this.appConfig.cronSecret, provided)) {
      throw new UnauthorizedException();
    }
    return true;
  }
}
