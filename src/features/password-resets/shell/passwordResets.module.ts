import { Module } from '@nestjs/common';
import { SessionsModule } from '../../sessions/shell/sessions.module.js';
import { PasswordResetsEffects } from './effect.js';
import { PasswordResetsController } from './http/passwordResets.controller.js';
import { PasswordChangedMail } from './mail/passwordChanged.mail.js';
import { ResetCodeMail } from './mail/resetCode.mail.js';
import { PasswordResetsService } from './passwordResets.service.js';

@Module({
  imports: [SessionsModule],
  controllers: [PasswordResetsController],
  providers: [
    PasswordResetsService,
    PasswordResetsEffects,
    ResetCodeMail,
    PasswordChangedMail,
  ],
})
export class PasswordResetsModule {}
