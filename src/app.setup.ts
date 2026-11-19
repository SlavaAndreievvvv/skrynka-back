import { type INestApplication, ValidationPipe } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import express, {
  type NextFunction,
  type Request,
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

const PASSWORD_CHANGE_PATH = `/${API_PREFIX}/${ACCOUNT_ROUTE}/${PASSWORD_ROUTE}`;
const parseLargeJson = express.json({ limit: PASSWORD_CHANGE_BODY_LIMIT });

/**
 * The password change sends every re-encrypted entry at once, far above the
 * default 100 KB. Only this route gets the larger limit. The function name must
 * not be `jsonParser`: Nest skips its own global JSON parser when a middleware
 * with that name is already registered. The global parser then sees the body
 * already parsed and leaves it alone.
 */
function parsePasswordChangeBody(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  parseLargeJson(req, res, next);
}

/** Global HTTP setup shared by main.ts and e2e tests. */
export function configureApp(app: INestApplication): INestApplication {
  const appConfig = app.get(AppConfigService);

  app.setGlobalPrefix(API_PREFIX);
  app.use(helmet());
  app.use(cookieParser());
  app.use(PASSWORD_CHANGE_PATH, parsePasswordChangeBody);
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
