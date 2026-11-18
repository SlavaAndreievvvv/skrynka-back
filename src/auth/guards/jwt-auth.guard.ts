import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type {
  AuthenticatedRequest,
  AuthUser,
} from '../../common/auth/auth-user.js';
import { IS_PUBLIC_KEY } from '../../common/auth/public.decorator.js';
import type { AccessTokenPayload } from '../auth.types.js';

const BEARER = /^Bearer (\S+)$/;

/** Boundary helper: the Authorization header is untrusted input. */
export function extractBearerToken(header: unknown): string | undefined {
  return typeof header === 'string' ? BEARER.exec(header)?.[1] : undefined;
}

function isPlainObject(
  candidate: unknown,
): candidate is Record<string, unknown> {
  return (
    typeof candidate === 'object' &&
    candidate !== null &&
    !Array.isArray(candidate)
  );
}

function isAccessTokenPayload(claims: unknown): claims is AccessTokenPayload {
  if (!isPlainObject(claims)) return false;
  const hasSubject = typeof claims.sub === 'string';
  const hasEmail = typeof claims.email === 'string';
  return hasSubject && hasEmail;
}

/**
 * Registered globally (APP_GUARD): every route needs a valid access token
 * unless it is marked `@Public()`. Exposes the caller as `req.user`.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (this.isPublic(ctx)) return true;

    const req = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = extractBearerToken(req.headers.authorization);
    if (!token) throw new UnauthorizedException();

    req.user = await this.verify(token);
    return true;
  }

  private isPublic(ctx: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(
      IS_PUBLIC_KEY,
      [ctx.getHandler(), ctx.getClass()],
    );
    return isPublic === true;
  }

  private async verify(token: string): Promise<AuthUser> {
    let claims: unknown;
    try {
      // Algorithm is pinned to HS256 in JwtModule verifyOptions.
      claims = await this.jwt.verifyAsync(token);
    } catch {
      throw new UnauthorizedException();
    }
    if (!isAccessTokenPayload(claims)) throw new UnauthorizedException();
    return { id: claims.sub, email: claims.email };
  }
}
