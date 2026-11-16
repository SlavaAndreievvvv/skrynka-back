import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type {
  AccessTokenPayload,
  AuthenticatedRequest,
  AuthUser,
} from '../auth.types.js';

const BEARER = /^Bearer (\S+)$/;

export function extractBearerToken(header: unknown): string | undefined {
  return typeof header === 'string' ? BEARER.exec(header)?.[1] : undefined;
}

function isAccessTokenPayload(value: unknown): value is AccessTokenPayload {
  const claims = value as Partial<AccessTokenPayload> | null;
  return typeof claims?.sub === 'string' && typeof claims.email === 'string';
}

/** Requires a valid access token and exposes the caller as `req.user`. */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = extractBearerToken(req.headers.authorization);
    if (!token) throw new UnauthorizedException();

    req.user = await this.verify(token);
    return true;
  }

  private async verify(token: string): Promise<AuthUser> {
    // Algorithm is pinned to HS256 in JwtModule verifyOptions.
    const claims: unknown = await this.jwt.verifyAsync(token).catch(() => null);
    if (!isAccessTokenPayload(claims)) throw new UnauthorizedException();
    return { id: claims.sub, email: claims.email };
  }
}
