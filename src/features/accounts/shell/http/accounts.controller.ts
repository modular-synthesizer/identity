import {
  Body,
  Controller,
  Get,
  Inject,
  Patch,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ApiProblemResponse } from '../../../../problem/problem.openapi.js';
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
@ApiProblemResponse(401, ['session/unauthenticated'])
@Controller('accounts')
export class AccountsController {
  constructor(
    @Inject(AccountsService) private readonly accounts: AccountsService,
  ) {}

  /** The account of the signed-in user. */
  @Get('me')
  @ApiOperation({ summary: 'Returns the account of the signed-in user' })
  @ApiOkResponse({ standardSchema: accountDto })
  getMyAccount(@CurrentSession() session: Session): Promise<AccountDto> {
    return this.accounts.get(session.accountId);
  }

  /** Changes the profile of the signed-in user. Fields left out are kept. */
  @Patch('me')
  @ApiOperation({
    summary: 'Changes the profile of the signed-in user',
    description:
      'Fields left out are kept. The email and the password cannot be changed here.',
  })
  @ApiOkResponse({ standardSchema: accountDto })
  @ApiProblemResponse(
    400,
    ['request/invalid'],
    '`request/invalid` (including for email or password)',
  )
  @ApiProblemResponse(409, ['account/username-taken'])
  updateMyProfile(
    @CurrentSession() session: Session,
    @Body({ schema: updateProfileDto }) body: UpdateProfileDto,
  ): Promise<AccountDto> {
    return this.accounts.updateProfile(session.accountId, body);
  }
}
