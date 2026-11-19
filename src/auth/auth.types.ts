/** JWT claims of the access token. */
export interface AccessTokenPayload {
  sub: string;
  email: string;
  /** users.credentials_version when the token was issued (see JwtAuthGuard). */
  ver: number;
}

/** Whom tokens are issued for. */
export interface TokenSubject {
  id: string;
  email: string;
  credentialsVersion: number;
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

/** An entry encrypted with the new key in the browser (base64). */
export interface ReencryptedEntry {
  id: string;
  iv: string;
  ciphertext: string;
}

export interface ChangePasswordInput {
  currentAuthKey: string;
  newAuthKey: string;
  newKdfSalt: string;
  newKdfIterations: number;
  /** Every entry of the user, re-encrypted; unreadable ones unchanged. */
  entries: ReencryptedEntry[];
}
