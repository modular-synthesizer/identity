import { Module } from '@nestjs/common';
import { SessionsModule } from '../../sessions/shell/sessions.module.js';
import { AccountsService } from './accounts.service.js';
import { AccountsController } from './http/accounts.controller.js';

@Module({
  imports: [SessionsModule],
  controllers: [AccountsController],
  providers: [AccountsService],
})
export class AccountsModule {}
