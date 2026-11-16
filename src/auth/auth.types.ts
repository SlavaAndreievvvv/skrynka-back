import type { Request } from 'express';

/** The authenticated caller, resolved from the access token. */
export interface AuthUser {
  id: string;
  email: string;
}

/** JWT claims of the access token. */
export interface AccessTokenPayload {
  sub: string;
  email: string;
}

export type AuthenticatedRequest = Request & { user: AuthUser };

export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
  refreshExpiresAt: Date;
}
