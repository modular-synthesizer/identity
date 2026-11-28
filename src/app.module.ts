import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ClockModule } from './clock/clock.js';
import { validateEnv } from './config/env.js';
import { DatabaseModule } from './database/database.module.js';
import { HealthController } from './health/health.controller.js';
import { MailCheckController } from './internal/mail-check.controller.js';
import { MailingModule } from './mailing/mailing.module.js';
import { RegistrationsModule } from './features/registrations/shell/registrations.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    ClockModule,
    DatabaseModule,
    MailingModule,
    RegistrationsModule,
  ],
  controllers: [HealthController, MailCheckController],
})
export class AppModule {}
