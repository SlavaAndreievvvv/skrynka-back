import {
  IsBase64Bytes,
  IsBase64Data,
} from '../../common/validation/decorators.js';

export const IV_BYTES = 12;
export const MAX_CIPHERTEXT_LENGTH = 100_000;

/** AES-256-GCM output produced in the browser; the server never sees plaintext. */
export class EntryPayloadDto {
  @IsBase64Bytes(IV_BYTES)
  iv: string;

  @IsBase64Data(MAX_CIPHERTEXT_LENGTH)
  ciphertext: string;
}
