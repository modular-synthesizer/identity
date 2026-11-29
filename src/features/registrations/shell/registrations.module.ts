import { Module } from '@nestjs/common';
import { SessionsModule } from '../../sessions/shell/sessions.module.js';
import { RegistrationsEffects } from './effect.js';
import { RegistrationsController } from './http/registrations.controller.js';
import { AccountExistsMail } from './mail/accountExists.mail.js';
import { ConfirmationCodeMail } from './mail/confirmationCode.mail.js';
import { RegistrationsService } from './registrations.service.js';

@Module({
  imports: [SessionsModule],
  controllers: [RegistrationsController],
  providers: [
    RegistrationsService,
    RegistrationsEffects,
    ConfirmationCodeMail,
    AccountExistsMail,
  ],
})
export class RegistrationsModule {}
