export interface KdfParamsResponse {
  kdfSalt: string;
  kdfIterations: number;
}

export interface AccessTokenResponse {
  accessToken: string;
}
