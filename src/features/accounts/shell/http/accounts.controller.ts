import { Controller, Get, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Session } from '../../../sessions/core/data/Session.type.js';
import {
  CurrentSession,
  SessionGuard,
} from '../../../sessions/shell/http/session.guard.js';
import { AccountsService } from '../accounts.service.js';
import { type AccountDto, accountDto } from './account.dto.js';

@ApiTags('accounts')
@ApiBearerAuth()
@UseGuards(SessionGuard)
@Controller('accounts')
export class AccountsController {
  constructor(private readonly accounts: AccountsService) {}

  /** The account of the signed-in user. */
  @Get('me')
  @ApiOkResponse({ standardSchema: accountDto })
  @ApiUnauthorizedResponse({ description: '`session/unauthenticated`' })
  me(@CurrentSession() session: Session): Promise<AccountDto> {
    return this.accounts.get(session.accountId);
  }
}
