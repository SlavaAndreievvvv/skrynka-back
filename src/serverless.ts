import type { RequestListener } from 'node:http';
import type { LogLevel } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configureApp } from './app.setup.js';

// Every cold start would otherwise log ~40 route-mapping lines that bury real errors.
const SERVERLESS_LOG_LEVELS: LogLevel[] = ['error', 'warn'];

/**
 * Entry for Vercel Functions (api/index.mjs): the same app as main.ts, but
 * initialised without listen(); the platform passes each request to it.
 */
export async function createRequestListener(): Promise<RequestListener> {
  const app = configureApp(
    await NestFactory.create(AppModule, { logger: SERVERLESS_LOG_LEVELS }),
  );
  await app.init();
  return app.getHttpAdapter().getInstance();
}
