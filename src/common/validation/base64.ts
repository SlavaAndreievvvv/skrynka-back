const B64 = '[A-Za-z0-9+/]';
const B64URL = '[A-Za-z0-9_-]';

/**
 * Standard padded base64 (RFC 4648 §4) that decodes to exactly `bytes` bytes.
 * e.g. 32 → 44 chars ending in "=", 16 → 24 chars ending in "==", 12 → 16 chars.
 */
export function buildBase64Pattern(bytes: number): RegExp {
  const fullGroupsChars = Math.floor(bytes / 3) * 4;
  const tail = [``, `${B64}{2}==`, `${B64}{3}=`][bytes % 3];
  return new RegExp(`^${B64}{${fullGroupsChars}}${tail}$`);
}

/** Unpadded base64url (RFC 4648 §5) that decodes to exactly `bytes` bytes. */
export function buildBase64UrlPattern(bytes: number): RegExp {
  return new RegExp(`^${B64URL}{${Math.ceil((bytes * 4) / 3)}}$`);
}

/** Any well-formed standard padded base64 string (including empty). */
export const BASE64_PATTERN = new RegExp(
  `^(?:${B64}{4})*(?:${B64}{2}==|${B64}{3}=)?$`,
);
