import { type ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { AuthenticatedRequest } from '../../common/auth/auth-user.js';
import { Public } from '../../common/auth/public.decorator.js';
import type { UsersRepository } from '../../users/users.repository.js';
import { extractBearerToken, JwtAuthGuard } from './jwt-auth.guard.js';

const jwt = new JwtService({
  secret: 'j'.repeat(48),
  signOptions: { algorithm: 'HS256', expiresIn: 900 },
  verifyOptions: { algorithms: ['HS256'] },
});
const STORED_VERSION = 2;
const users = { findCredentialsVersion: vi.fn() };
const guard = new JwtAuthGuard(
  jwt,
  new Reflector(),
  users as unknown as UsersRepository,
);

beforeEach(() => {
  users.findCredentialsVersion.mockReset().mockResolvedValue(STORED_VERSION);
});

class ProtectedController {
  handler() {}
}

@Public()
class PublicController {
  handler() {}
}

function contextWith(
  authorization?: string,
  controller: new () => { handler(): void } = ProtectedController,
) {
  const req = { headers: { authorization } } as unknown as AuthenticatedRequest;
  const ctx = {
    switchToHttp: () => ({ getRequest: () => req }),
    getHandler: () => controller.prototype.handler,
    getClass: () => controller,
  } as unknown as ExecutionContext;
  return { req, ctx };
}

describe('extractBearerToken', () => {
  it.each([
    ['Bearer abc.def.ghi', 'abc.def.ghi'],
    ['bearer abc', undefined],
    ['Bearer', undefined],
    ['Bearer a b', undefined],
    ['Basic abc', undefined],
    [undefined, undefined],
    [['Bearer abc'], undefined],
  ])('%j → %j', (header, expected) => {
    expect(extractBearerToken(header)).toBe(expected);
  });
});

describe('JwtAuthGuard', () => {
  it('sets req.user from a valid token', async () => {
    const token = await jwt.signAsync({
      sub: 'user-id',
      email: 'a@b.co',
      ver: STORED_VERSION,
    });
    const { req, ctx } = contextWith(`Bearer ${token}`);
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(req.user).toEqual({ id: 'user-id', email: 'a@b.co' });
    expect(users.findCredentialsVersion).toHaveBeenCalledWith('user-id');
  });

  it('rejects a token issued before the last master-password change', async () => {
    const token = await jwt.signAsync({
      sub: 'user-id',
      email: 'a@b.co',
      ver: STORED_VERSION - 1,
    });
    await expect(
      guard.canActivate(contextWith(`Bearer ${token}`).ctx),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a token of a user that no longer exists', async () => {
    users.findCredentialsVersion.mockResolvedValue(null);
    const token = await jwt.signAsync({
      sub: 'gone',
      email: 'a@b.co',
      ver: STORED_VERSION,
    });
    await expect(
      guard.canActivate(contextWith(`Bearer ${token}`).ctx),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a token without a credentials version (issued before versions existed)', async () => {
    const token = await jwt.signAsync({ sub: 'user-id', email: 'a@b.co' });
    await expect(
      guard.canActivate(contextWith(`Bearer ${token}`).ctx),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it.each([
    ['no header', undefined],
    ['garbage', 'Bearer garbage'],
    [
      'wrong secret',
      `Bearer ${new JwtService({ secret: 'x'.repeat(48) }).sign({ sub: 'u', email: 'e' })}`,
    ],
  ])('rejects %s on a protected route', async (_case, header) => {
    await expect(
      guard.canActivate(contextWith(header).ctx),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a validly signed token without the expected claims', async () => {
    const token = await jwt.signAsync({ foo: 'bar' });
    await expect(
      guard.canActivate(contextWith(`Bearer ${token}`).ctx),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('lets @Public() routes through without a token', async () => {
    const { req, ctx } = contextWith(undefined, PublicController);
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(req.user).toBeUndefined();
  });
});
