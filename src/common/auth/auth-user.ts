import type { Request } from 'express';

/** The authenticated caller, resolved from the access token by the global JwtAuthGuard. */
export interface AuthUser {
  id: string;
  email: string;
}

export type AuthenticatedRequest = Request & { user: AuthUser };
