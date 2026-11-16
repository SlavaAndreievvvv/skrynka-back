/** JWT claims of the access token. */
export interface AccessTokenPayload {
  sub: string;
  email: string;
}

export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
  refreshExpiresAt: Date;
}

export interface KdfParams {
  kdfSalt: string;
  kdfIterations: number;
}

/** Service input: plain data, decoupled from the validation DTO classes. */
export interface LoginInput {
  /** Already normalized (trim + lowercase). */
  email: string;
  authKey: string;
}

export interface RegisterInput extends LoginInput, KdfParams {}
