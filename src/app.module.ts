import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { GLOBAL_THROTTLE } from './app.constants.js';
import { AuthModule } from './auth/auth.module.js';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard.js';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter.js';
import { AppConfigModule } from './config/app-config.module.js';
import { AppConfigService } from './config/app-config.service.js';
import { DbModule } from './db/db.module.js';
import { EntriesModule } from './entries/entries.module.js';
import { MaintenanceModule } from './maintenance/maintenance.module.js';
import { RateLimitsModule } from './rate-limits/rate-limits.module.js';
import { PostgresThrottlerStorage } from './rate-limits/storage/postgres-throttler-storage.js';

@Module({
  imports: [
    AppConfigModule,
    ThrottlerModule.forRootAsync({
      imports: [RateLimitsModule],
      inject: [AppConfigService, PostgresThrottlerStorage],
      // `undefined` storage → the throttler's own in-memory store.
      useFactory: (
        appConfig: AppConfigService,
        postgresStorage: PostgresThrottlerStorage,
      ) => ({
        throttlers: [GLOBAL_THROTTLE],
        storage:
          appConfig.throttleStore === 'postgres' ? postgresStorage : undefined,
      }),
    }),
    DbModule,
    AuthModule,
    EntriesModule,
    MaintenanceModule,
  ],
  providers: [
    // Order matters: rate limiting runs before authentication.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    // Secure by default: every route needs an access token unless @Public().
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
