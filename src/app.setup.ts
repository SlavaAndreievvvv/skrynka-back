import { type INestApplication, ValidationPipe } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import express, {
  type Express,
  type NextFunction,
  type Request,
  type RequestHandler,
  type Response,
} from 'express';
import helmet from 'helmet';
import { API_PREFIX } from './app.constants.js';
import {
  ACCOUNT_ROUTE,
  PASSWORD_CHANGE_BODY_LIMIT,
  PASSWORD_ROUTE,
} from './auth/auth.constants.js';
import { AppConfigService } from './config/app-config.service.js';
import {
  ENTRIES_ROUTE,
  IMPORT_BODY_LIMIT,
  IMPORT_ROUTE,
} from './entries/entries.constants.js';

/** Routes that carry many entries at once; everything else keeps the default 100 KB. */
const LARGE_BODY_ROUTES = [
  {
    path: `/${API_PREFIX}/${ACCOUNT_ROUTE}/${PASSWORD_ROUTE}`,
    limit: PASSWORD_CHANGE_BODY_LIMIT,
  },
  {
    path: `/${API_PREFIX}/${ENTRIES_ROUTE}/${IMPORT_ROUTE}`,
    limit: IMPORT_BODY_LIMIT,
  },
] as const;

/**
 * A JSON parser with a larger limit for one route. The returned function must
 * not be named `jsonParser`: Nest skips its own global JSON parser when a
 * middleware with that name is already registered. The global parser then
 * sees the body already parsed and leaves it alone.
 */
function buildLargeBodyParser(limit: string): RequestHandler {
  const parseJson = express.json({ limit });
  return function parseLargeJsonBody(
    req: Request,
    res: Response,
    next: NextFunction,
  ) {
    parseJson(req, res, next);
  };
}

function preventCaching(_req: Request, res: Response, next: NextFunction) {
  res.setHeader('Cache-Control', 'no-store');
  next();
}

/** Global HTTP setup shared by main.ts and e2e tests. */
export function configureApp(app: INestApplication): INestApplication {
  const appConfig = app.get(AppConfigService);

  // Vercel overwrites X-Forwarded-For with the visitor's IP, so the rate limiter keys on the client, not the proxy.
  if (appConfig.trustProxy) {
    const expressApp: Express = app.getHttpAdapter().getInstance();
    expressApp.set('trust proxy', true);
  }
  app.setGlobalPrefix(API_PREFIX);
  app.use(helmet());
  // Responses carry ciphertext and tokens: no browser, CDN or proxy (Vercel rewrites honour it) may store them.
  app.use(preventCaching);
  app.use(cookieParser());
  for (const route of LARGE_BODY_ROUTES) {
    app.use(route.path, buildLargeBodyParser(route.limit));
  }
  app.enableCors({ origin: appConfig.webOrigin, credentials: true });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.enableShutdownHooks();
  return app;
}
