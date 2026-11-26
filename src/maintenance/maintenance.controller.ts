import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import { Public } from '../common/auth/public.decorator.js';
import { CronSecretGuard } from './guards/cron-secret.guard.js';
import { MAINTENANCE_ROUTE, PURGE_ROUTE } from './maintenance.constants.js';
import { MaintenanceService } from './maintenance.service.js';

// No access token here: the caller is Vercel Cron, authenticated by CronSecretGuard.
@Public()
@UseGuards(CronSecretGuard)
@Controller(MAINTENANCE_ROUTE)
export class MaintenanceController {
  constructor(private readonly maintenance: MaintenanceService) {}

  @Get(PURGE_ROUTE)
  @HttpCode(HttpStatus.NO_CONTENT)
  purge(): Promise<void> {
    return this.maintenance.purgeExpired();
  }
}
