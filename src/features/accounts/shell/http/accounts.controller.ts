import { Body, Controller, Get, Inject, Patch } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiProblemResponse } from '../../../../problem/problem.openapi.js';
import {
  CurrentAuth,
  RequirePermissions,
} from '../../../../access-tokens/access-token.guard.js';
import type { AccessTokenSubject } from '../../../../access-tokens/access-tokens.js';
import { AccountsService } from '../accounts.service.js';
import {
  type AccountDto,
  accountDto,
  type UpdateProfileDto,
  updateProfileDto,
} from './account.dto.js';

@ApiTags('accounts')
@Controller('accounts')
export class AccountsController {
  constructor(
    @Inject(AccountsService) private readonly accounts: AccountsService,
  ) {}

  /** The account of the signed-in user. */
  @Get('me')
  @RequirePermissions()
  @ApiOperation({ summary: 'Returns the account of the signed-in user' })
  @ApiOkResponse({ standardSchema: accountDto })
  getMyAccount(@CurrentAuth() auth: AccessTokenSubject): Promise<AccountDto> {
    return this.accounts.get(auth.accountId);
  }

  /** Changes the profile of the signed-in user. Fields left out are kept. */
  @Patch('me')
  @RequirePermissions()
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
    @CurrentAuth() auth: AccessTokenSubject,
    @Body({ schema: updateProfileDto }) body: UpdateProfileDto,
  ): Promise<AccountDto> {
    return this.accounts.updateProfile(auth.accountId, body);
  }
}
