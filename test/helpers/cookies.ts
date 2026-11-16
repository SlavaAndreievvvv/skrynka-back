import type { Response } from 'supertest';

const COOKIE_NAME = 'skrynka_rt';

function readSetCookieLines(res: Response): string[] {
  const setCookie: unknown = res.headers['set-cookie'];
  if (!Array.isArray(setCookie)) return [];
  return setCookie.filter((line): line is string => typeof line === 'string');
}

/** Full Set-Cookie line that sets (not clears) the refresh cookie. */
export function refreshCookieLine(res: Response): string {
  const line = readSetCookieLines(res).find(
    (setCookie) =>
      setCookie.startsWith(`${COOKIE_NAME}=`) &&
      !setCookie.startsWith(`${COOKIE_NAME}=;`),
  );
  if (!line) throw new Error('response has no refresh cookie');
  return line;
}

/** `skrynka_rt=<token>` — ready for the Cookie request header. */
export function refreshCookie(res: Response): string {
  return refreshCookieLine(res).split(';')[0];
}

export function refreshTokenOf(cookie: string): string {
  return cookie.slice(COOKIE_NAME.length + 1);
}
