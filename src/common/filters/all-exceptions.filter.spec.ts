import {
  type ArgumentsHost,
  type HttpServer,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import { DrizzleQueryError } from 'drizzle-orm';
import { AllExceptionsFilter } from './all-exceptions.filter.js';

const SECRET_PARAM = 'SECRET-TOKEN-HASH';

function setup(options: { replyThrows?: boolean } = {}) {
  const adapter = {
    isHeadersSent: vi.fn().mockReturnValue(false),
    reply: vi.fn(() => {
      if (options.replyThrows) throw new Error('adapter broke');
    }),
    end: vi.fn(),
  };
  const response = {
    headersSent: false,
    status: vi.fn().mockReturnThis(),
    json: vi.fn(),
  };
  const host = {
    getArgByIndex: () => response,
    switchToHttp: () => ({ getResponse: () => response }),
  } as unknown as ArgumentsHost;
  const filter = new AllExceptionsFilter(adapter as unknown as HttpServer);
  const errorLog = vi
    .spyOn(Logger.prototype, 'error')
    .mockImplementation(() => {});
  const warnLog = vi
    .spyOn(Logger.prototype, 'warn')
    .mockImplementation(() => {});
  return { filter, adapter, response, host, errorLog, warnLog };
}

const logged = (logSpy: { mock: { calls: unknown[][] } }) =>
  logSpy.mock.calls.map((logCall) => String(logCall[0])).join('\n');

describe('AllExceptionsFilter', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('HttpException → the exact Nest default body, nothing logged', () => {
    const { filter, adapter, host, errorLog, warnLog } = setup();
    filter.catch(new NotFoundException(), host);

    expect(adapter.reply).toHaveBeenCalledWith(
      expect.anything(),
      { message: 'Not Found', statusCode: 404 },
      404,
    );
    expect(errorLog).not.toHaveBeenCalled();
    expect(warnLog).not.toHaveBeenCalled();
  });

  it('ThrottlerException keeps its 429', () => {
    const { filter, adapter, host } = setup();
    filter.catch(new ThrottlerException(), host);
    expect(adapter.reply).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      429,
    );
  });

  it('a DB error → generic 500, and the log has no SQL params', () => {
    const { filter, adapter, host, errorLog } = setup();
    const dbError = new DrizzleQueryError(
      'delete from refresh_tokens where token_hash = $1',
      [SECRET_PARAM],
    );

    filter.catch(dbError, host);

    expect(adapter.reply).toHaveBeenCalledWith(
      expect.anything(),
      { statusCode: 500, message: 'Internal server error' },
      500,
    );
    expect(logged(errorLog)).toContain('DrizzleQueryError');
    expect(logged(errorLog)).not.toContain(SECRET_PARAM);
  });

  it('a body-parser error keeps its status and Nest message; logged as a warning without the body', () => {
    const { filter, adapter, host, warnLog } = setup();
    const parseError = Object.assign(
      new SyntaxError('Unexpected token in {"authKey":"SECRET"'),
      {
        status: 400,
        statusCode: 400,
        expose: true,
        type: 'entity.parse.failed',
      },
    );

    filter.catch(parseError, host);

    expect(adapter.reply).toHaveBeenCalledWith(
      expect.anything(),
      { statusCode: 400, message: parseError.message },
      400,
    );
    expect(logged(warnLog)).toContain('statusCode=400');
    expect(logged(warnLog)).not.toContain('SECRET');
  });

  it('never throws: a broken adapter falls back to a plain 500', () => {
    const { filter, host, response } = setup({ replyThrows: true });
    expect(() => filter.catch(new Error('x'), host)).not.toThrow();
    expect(response.status).toHaveBeenCalledWith(500);
    expect(response.json).toHaveBeenCalledWith({
      statusCode: 500,
      message: 'Internal server error',
    });
  });
});
