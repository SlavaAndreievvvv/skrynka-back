import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { sql } from 'drizzle-orm';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/app.setup.js';
import { DB, type Database } from '../../src/db/db.module.js';

export type TestApp = INestApplication<App>;

/** Full app with the same global setup as production (own in-memory rate-limit store). */
export async function createTestApp(): Promise<TestApp> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = moduleRef.createNestApplication<TestApp>();
  configureApp(app);
  await app.init();
  return app;
}

export const http = (app: TestApp) => request(app.getHttpServer());

export const getDb = (app: TestApp) => app.get<Database>(DB);

/**
 * Unique, lowercase email namespace for one test file
 * (the server normalizes emails to lowercase).
 */
export function testNamespace(tag: string): string {
  const random = globalThis.crypto.randomUUID().slice(0, 8);
  return `e2e-${tag}-${Date.now().toString(36)}-${random}`.toLowerCase();
}

/** Deletes users (and, by cascade, their entries and tokens) created by a test file. */
export async function deleteTestUsers(
  app: TestApp,
  namespace: string,
): Promise<void> {
  await getDb(app).execute(
    sql`delete from users where email like ${namespace + '%'}`,
  );
}
