import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  UseGuards,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Clock } from '../../../../clock/clock.js';
import { InternalGuard } from '../../../../internal/internal.guard.js';
import { purge } from '../../core/processes/purge.process.js';
import { MaintenanceEffects } from '../effect.js';

/**
 * Called every night by Vercel Cron (see `vercel.json`), with
 * `Authorization: Bearer <CRON_SECRET>`. Vercel Cron only sends GET requests.
 */
@ApiExcludeController()
@UseGuards(InternalGuard)
@Controller('internal/purge')
export class PurgeController {
  constructor(
    @Inject(MaintenanceEffects) private readonly effects: MaintenanceEffects,
    @Inject(Clock) private readonly clock: Clock,
  ) {}

  @Get()
  @HttpCode(HttpStatus.NO_CONTENT)
  async purge(): Promise<void> {
    await this.effects.runAll(purge(this.clock.now()).effects);
  }
}
