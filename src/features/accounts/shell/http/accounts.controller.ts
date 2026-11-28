import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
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
import {
  type AccountDto,
  accountDto,
  type UpdateProfileDto,
  updateProfileDto,
} from './account.dto.js';

@ApiTags('accounts')
@ApiBearerAuth()
@UseGuards(SessionGuard)
@ApiUnauthorizedResponse({ description: '`session/unauthenticated`' })
@Controller('accounts')
export class AccountsController {
  constructor(private readonly accounts: AccountsService) {}

  /** The account of the signed-in user. */
  @Get('me')
  @ApiOkResponse({ standardSchema: accountDto })
  me(@CurrentSession() session: Session): Promise<AccountDto> {
    return this.accounts.get(session.accountId);
  }

  /** Changes the profile of the signed-in user. Fields left out are kept. */
  @Patch('me')
  @ApiOkResponse({ standardSchema: accountDto })
  @ApiBadRequestResponse({
    description: '`request/invalid` (including for email or password)',
  })
  @ApiConflictResponse({ description: '`account/username-taken`' })
  updateProfile(
    @CurrentSession() session: Session,
    @Body({ schema: updateProfileDto }) body: UpdateProfileDto,
  ): Promise<AccountDto> {
    return this.accounts.updateProfile(session.accountId, body);
  }
}
