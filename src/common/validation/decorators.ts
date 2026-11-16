import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsNotEmpty,
  Matches,
  MaxLength,
  type ValidationArguments,
} from 'class-validator';
import { BASE64_PATTERN, buildBase64Pattern } from './base64.js';

/** RFC 5321 practical upper bound for an address. */
const EMAIL_MAX_LENGTH = 254;

export function normalizeEmail(value: unknown): unknown {
  return typeof value === 'string' ? value.trim().toLowerCase() : value;
}

/** Trims and lowercases, then validates as an email address. */
export const IsNormalizedEmail = () =>
  applyDecorators(
    Transform(({ value }: { value: unknown }) => normalizeEmail(value)),
    IsEmail(),
    MaxLength(EMAIL_MAX_LENGTH),
  );

/** Standard base64 that decodes to exactly `bytes` bytes. */
export const IsBase64Bytes = (bytes: number) =>
  Matches(buildBase64Pattern(bytes), {
    message: ({ property }: ValidationArguments) =>
      `${property} must be base64 of ${bytes} bytes`,
  });

/** Non-empty standard base64 of at most `maxLength` characters. */
export const IsBase64Data = (maxLength: number) =>
  applyDecorators(
    IsNotEmpty(),
    MaxLength(maxLength),
    Matches(BASE64_PATTERN, {
      message: ({ property }: ValidationArguments) =>
        `${property} must be base64`,
    }),
  );
