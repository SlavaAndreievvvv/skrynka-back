import { DrizzleQueryError } from 'drizzle-orm';
import pg from 'pg';
import { describeErrorSafely } from './describe-error.js';

const SECRET_PARAMS = [
  '$argon2id$v=19$m=65536$SECRET-HASH',
  'SECRET-CIPHERTEXT',
];

function buildUniqueViolation(): DrizzleQueryError {
  const cause = new pg.DatabaseError(
    'duplicate key value violates unique constraint',
    0,
    'error',
  );
  cause.code = '23505';
  cause.constraint = 'users_email_unique';
  cause.table = 'users';
  cause.detail = 'Key (email)=(victim@example.com) already exists.';
  return new DrizzleQueryError(
    'insert into "users" ("email", "auth_hash") values ($1, $2)',
    SECRET_PARAMS,
    cause,
  );
}

describe('describeErrorSafely', () => {
  it('never contains SQL params, pg detail or messages', () => {
    const description = describeErrorSafely(buildUniqueViolation());
    for (const secret of [
      ...SECRET_PARAMS,
      'victim@example.com',
      'Failed query',
    ]) {
      expect(description).not.toContain(secret);
    }
  });

  it('keeps what is needed to debug: classes, pg code, constraint, table, stack frames', () => {
    const description = describeErrorSafely(buildUniqueViolation());
    expect(description).toContain('DrizzleQueryError');
    expect(description).toContain(
      'DatabaseError(code=23505, constraint=users_email_unique, table=users)',
    );
    expect(description).toMatch(/\n\s+at /);
  });

  it('drops the message of body-parser errors (they quote the request body)', () => {
    const parseError = Object.assign(
      new SyntaxError('Unexpected token in JSON: {"authKey":"SECRET-KEY"'),
      { statusCode: 400, type: 'entity.parse.failed' },
    );
    const description = describeErrorSafely(parseError);
    expect(description).toContain(
      'SyntaxError(statusCode=400, type=entity.parse.failed)',
    );
    expect(description).not.toContain('SECRET-KEY');
  });

  it('survives non-errors and throwing getters', () => {
    const hostile = {
      get code(): string {
        throw new Error('boom');
      },
    };
    expect(describeErrorSafely('a string')).toBe('string');
    expect(describeErrorSafely(null)).toBe('object');
    expect(describeErrorSafely(hostile)).toBe('Object');
  });

  it('stops at a bounded cause depth', () => {
    const loop: { cause?: unknown } = {};
    loop.cause = loop;
    expect(describeErrorSafely(loop).split(' <- ')).toHaveLength(3);
  });
});
