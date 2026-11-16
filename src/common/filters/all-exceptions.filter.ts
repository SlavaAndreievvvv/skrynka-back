import {
  type ArgumentsHost,
  Catch,
  type HttpServer,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { type AbstractHttpAdapter, BaseExceptionFilter } from '@nestjs/core';
import type { Response } from 'express';
import { describeErrorSafely } from './describe-error.js';

const INTERNAL_ERROR_BODY = {
  statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
  message: 'Internal server error',
} as const;

/**
 * Global filter (APP_FILTER). Responses are exactly Nest's defaults, so the
 * API contract does not change. What changes is logging: Nest's default
 * handler logs the whole error object, and a Drizzle query error message
 * contains every SQL parameter (auth hashes, token hashes, ciphertext).
 * Here only `describeErrorSafely` output is logged. The filter never throws.
 */
@Catch()
export class AllExceptionsFilter extends BaseExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  override catch(exception: unknown, host: ArgumentsHost): void {
    try {
      super.catch(exception, host);
    } catch (filterFailure) {
      this.sendFallbackResponse(host, filterFailure);
    }
  }

  /** Non-HttpException errors: same reply as Nest, safe logging. */
  override handleUnknownError(
    exception: unknown,
    host: ArgumentsHost,
    applicationRef: AbstractHttpAdapter | HttpServer,
  ): void {
    const replyBody = this.isHttpError(exception)
      ? {
          statusCode: exception.statusCode,
          message: this.getHttpErrorMessage(exception),
        }
      : INTERNAL_ERROR_BODY;
    const response: unknown = host.getArgByIndex(1);

    if (applicationRef.isHeadersSent(response)) {
      applicationRef.end(response);
    } else {
      applicationRef.reply(response, replyBody, replyBody.statusCode);
    }
    this.logFailure(replyBody.statusCode, exception);
  }

  private logFailure(statusCode: number, exception: unknown): void {
    const description = describeErrorSafely(exception);
    if (statusCode >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(description);
      return;
    }
    this.logger.warn(description);
  }

  private sendFallbackResponse(
    host: ArgumentsHost,
    filterFailure: unknown,
  ): void {
    this.logger.error(
      `Exception filter failed: ${describeErrorSafely(filterFailure)}`,
    );
    try {
      const response = host.switchToHttp().getResponse<Response>();
      if (response.headersSent) return;
      response.status(INTERNAL_ERROR_BODY.statusCode).json(INTERNAL_ERROR_BODY);
    } catch {
      // Nothing safe is left to do: the transport itself is broken.
    }
  }
}
