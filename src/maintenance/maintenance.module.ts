import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { RateLimitsModule } from '../rate-limits/rate-limits.module.js';
import { CronSecretGuard } from './guards/cron-secret.guard.js';
import { MaintenanceController } from './maintenance.controller.js';
import { MaintenanceService } from './maintenance.service.js';

@Module({
  imports: [AuthModule, RateLimitsModule],
  controllers: [MaintenanceController],
  providers: [MaintenanceService, CronSecretGuard],
})
export class MaintenanceModule {}
