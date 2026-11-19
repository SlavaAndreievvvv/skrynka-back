import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { EntryPayloadDto } from '../../common/dto/entry-payload.dto.js';
import { IsBase64Bytes } from '../../common/validation/decorators.js';
import {
  AUTH_KEY_BYTES,
  KDF_SALT_BYTES,
  MAX_KDF_ITERATIONS,
  MAX_REENCRYPTED_ENTRIES,
  MIN_KDF_ITERATIONS,
} from '../auth.constants.js';

/** One entry re-encrypted with the new key in the browser. */
export class ReencryptedEntryDto extends EntryPayloadDto {
  @IsUUID()
  id: string;
}

/** Everything a master-password change needs; the server never sees either password. */
export class ChangePasswordDto {
  /** Proves the caller knows the current master password (fresh, not just a token). */
  @IsBase64Bytes(AUTH_KEY_BYTES)
  currentAuthKey: string;

  @IsBase64Bytes(AUTH_KEY_BYTES)
  newAuthKey: string;

  @IsBase64Bytes(KDF_SALT_BYTES)
  newKdfSalt: string;

  @IsInt()
  @Min(MIN_KDF_ITERATIONS)
  @Max(MAX_KDF_ITERATIONS)
  newKdfIterations: number;

  @IsArray()
  @ArrayMaxSize(MAX_REENCRYPTED_ENTRIES)
  @ValidateNested({ each: true })
  @Type(() => ReencryptedEntryDto)
  entries: ReencryptedEntryDto[];
}
