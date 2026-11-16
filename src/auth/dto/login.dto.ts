import {
  IsBase64Bytes,
  IsNormalizedEmail,
} from '../../common/validation/decorators.js';
import { AUTH_KEY_BYTES } from '../auth.constants.js';

export class LoginDto {
  @IsNormalizedEmail()
  email: string;

  /** HKDF("skrynka/auth") of the master key; never the master password. */
  @IsBase64Bytes(AUTH_KEY_BYTES)
  authKey: string;
}
