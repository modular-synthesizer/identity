import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AccessTokensModule } from './access-tokens/access-tokens.module.js';
import { ClockModule } from './clock/clock.js';
import { validateEnv } from './config/env.js';
import { DatabaseModule } from './database/database.module.js';
import { HealthController } from './health/health.controller.js';
import { MailingModule } from './mailing/mailing.module.js';
import { AuthorizationModule } from './features/authorization/shell/authorization.module.js';
import { AccountsModule } from './features/accounts/shell/accounts.module.js';
import { PasswordResetsModule } from './features/password-resets/shell/passwordResets.module.js';
import { MaintenanceModule } from './features/maintenance/shell/maintenance.module.js';
import { RegistrationsModule } from './features/registrations/shell/registrations.module.js';
import { SessionsModule } from './features/sessions/shell/sessions.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    ClockModule,
    DatabaseModule,
    AccessTokensModule,
    MailingModule,
    RegistrationsModule,
    PasswordResetsModule,
    SessionsModule,
    AccountsModule,
    AuthorizationModule,
    MaintenanceModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
