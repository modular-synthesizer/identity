import { Module } from '@nestjs/common';
import { SessionsModule } from '../../sessions/shell/sessions.module.js';
import { AccountsService } from './accounts.service.js';
import { AccountsEffects } from './effect.js';
import { AccountsController } from './http/accounts.controller.js';

@Module({
  imports: [SessionsModule],
  controllers: [AccountsController],
  providers: [AccountsService, AccountsEffects],
})
export class AccountsModule {}
