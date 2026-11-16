import { IsInt, Max, Min } from 'class-validator';
import { IsBase64Bytes } from '../../common/validation/decorators.js';
import {
  KDF_SALT_BYTES,
  MAX_KDF_ITERATIONS,
  MIN_KDF_ITERATIONS,
} from '../auth.constants.js';
import { LoginDto } from './login.dto.js';

export class RegisterDto extends LoginDto {
  @IsBase64Bytes(KDF_SALT_BYTES)
  kdfSalt: string;

  @IsInt()
  @Min(MIN_KDF_ITERATIONS)
  @Max(MAX_KDF_ITERATIONS)
  kdfIterations: number;
}
