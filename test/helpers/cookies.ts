import type { Response } from 'supertest';

const COOKIE_NAME = 'skrynka_rt';

/** Full Set-Cookie line that sets (not clears) the refresh cookie. */
export function refreshCookieLine(res: Response): string {
  const lines =
    (res.headers['set-cookie'] as unknown as string[] | undefined) ?? [];
  const line = lines.find(
    (l) => l.startsWith(`${COOKIE_NAME}=`) && !l.startsWith(`${COOKIE_NAME}=;`),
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
