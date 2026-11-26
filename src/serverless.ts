import type { RequestListener } from 'node:http';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configureApp } from './app.setup.js';

/**
 * Entry for Vercel Functions (api/index.mjs): the same app as main.ts, but
 * initialised without listen(); the platform passes each request to it.
 */
export async function createRequestListener(): Promise<RequestListener> {
  const app = configureApp(await NestFactory.create(AppModule));
  await app.init();
  return app.getHttpAdapter().getInstance();
}
