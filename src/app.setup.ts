import { type INestApplication, ValidationPipe } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { API_PREFIX } from './app.constants.js';
import { AppConfigService } from './config/app-config.service.js';

/** Global HTTP setup shared by main.ts and e2e tests. */
export function configureApp(app: INestApplication): INestApplication {
  const appConfig = app.get(AppConfigService);

  app.setGlobalPrefix(API_PREFIX);
  app.use(helmet());
  app.use(cookieParser());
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
