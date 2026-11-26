import { type ExecutionContext, UnauthorizedException } from '@nestjs/common';
import type { AppConfigService } from '../../config/app-config.service.js';
import { CronSecretGuard, isCronSecretValid } from './cron-secret.guard.js';

const SECRET = 'c'.repeat(48);

function contextWith(authorization?: string): ExecutionContext {
  const req = { headers: { authorization } };
  return {
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
}

function guardFor(cronSecret: string | null) {
  return new CronSecretGuard({ cronSecret } as AppConfigService);
}

describe('isCronSecretValid', () => {
  it('accepts only the exact secret', () => {
    expect(isCronSecretValid(SECRET, SECRET)).toBe(true);
    expect(isCronSecretValid(SECRET, SECRET.slice(1))).toBe(false);
    expect(isCronSecretValid(SECRET, `${SECRET}x`)).toBe(false);
    expect(isCronSecretValid(SECRET, undefined)).toBe(false);
  });

  it('rejects everything when no secret is configured', () => {
    expect(isCronSecretValid(null, '')).toBe(false);
    expect(isCronSecretValid(null, SECRET)).toBe(false);
  });
});

describe('CronSecretGuard', () => {
  it('lets Vercel Cron in with the Bearer secret', () => {
    expect(guardFor(SECRET).canActivate(contextWith(`Bearer ${SECRET}`))).toBe(
      true,
    );
  });

  it.each([
    ['no header', undefined],
    ['a wrong secret', `Bearer ${'x'.repeat(48)}`],
    ['the secret without Bearer', SECRET],
  ])('rejects %s with 401', (_case, authorization) => {
    expect(() =>
      guardFor(SECRET).canActivate(contextWith(authorization)),
    ).toThrow(UnauthorizedException);
  });

  it('is closed when CRON_SECRET is not set', () => {
    expect(() =>
      guardFor(null).canActivate(contextWith(`Bearer ${SECRET}`)),
    ).toThrow(UnauthorizedException);
  });
});
