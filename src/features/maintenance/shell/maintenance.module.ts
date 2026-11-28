import { Module } from '@nestjs/common';
import { MaintenanceEffects } from './effect.js';
import { PurgeController } from './http/purge.controller.js';

@Module({
  controllers: [PurgeController],
  providers: [MaintenanceEffects],
})
export class MaintenanceModule {}
