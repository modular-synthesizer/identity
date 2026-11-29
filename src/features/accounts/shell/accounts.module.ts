import { Module } from '@nestjs/common';
import { AccountsService } from './accounts.service.js';
import { AccountsEffects } from './effect.js';
import { AccountsController } from './http/accounts.controller.js';

@Module({
  controllers: [AccountsController],
  providers: [AccountsService, AccountsEffects],
})
export class AccountsModule {}
