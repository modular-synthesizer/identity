import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Patch,
  Query,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  CurrentAuth,
  RequirePermissions,
} from '../../../../access-tokens/access-token.guard.js';
import type { AccessTokenSubject } from '../../../../access-tokens/access-tokens.js';
import { ApiProblemResponse } from '../../../../problem/problem.openapi.js';
import { idParam } from '../../../authorization/shell/http/authorization.dto.js';
import { AccountsService } from '../accounts.service.js';
import {
  type AccountDetailsDto,
  accountDetailsDto,
  type AccountPageDto,
  accountPageDto,
  type ListAccountsQuery,
  listAccountsQuery,
  type UpdateProfileDto,
  updateProfileDto,
} from './account.dto.js';

@ApiTags('accounts')
@Controller('accounts')
export class AccountsController {
  constructor(
    @Inject(AccountsService) private readonly accounts: AccountsService,
  ) {}

  // `me` routes come first: Express would otherwise take `me` for an `:id`.

  /** The account of the signed-in user. */
  @Get('me')
  @RequirePermissions()
  @ApiOperation({
    summary: 'Returns the account of the signed-in user',
    description: 'With its roles and the permissions they grant now.',
  })
  @ApiOkResponse({ standardSchema: accountDetailsDto })
  getMyAccount(
    @CurrentAuth() auth: AccessTokenSubject,
  ): Promise<AccountDetailsDto> {
    return this.accounts.getMine(auth.accountId);
  }

  /** Changes the profile of the signed-in user. Fields left out are kept. */
  @Patch('me')
  @RequirePermissions()
  @ApiOperation({
    summary: 'Changes the profile of the signed-in user',
    description:
      'Fields left out are kept. The email and the password cannot be changed here.',
  })
  @ApiOkResponse({ standardSchema: accountDetailsDto })
  @ApiProblemResponse(
    400,
    ['request/invalid'],
    '`request/invalid` (including for email or password)',
  )
  @ApiProblemResponse(409, ['account/username-taken'])
  updateMyProfile(
    @CurrentAuth() auth: AccessTokenSubject,
    @Body({ schema: updateProfileDto }) body: UpdateProfileDto,
  ): Promise<AccountDetailsDto> {
    return this.accounts.updateProfile(auth.accountId, body);
  }

  @Get()
  @RequirePermissions('accounts:read')
  @ApiOperation({
    summary: 'Lists the accounts',
    description:
      'Oldest first, by pages: pass the `nextCursor` of a page as `cursor` for the next one.',
  })
  @ApiOkResponse({ standardSchema: accountPageDto })
  @ApiProblemResponse(400, ['request/invalid'])
  listAccounts(
    @Query({ schema: listAccountsQuery }) query: ListAccountsQuery,
  ): Promise<AccountPageDto> {
    return this.accounts.list(query);
  }

  @Get(':id')
  @RequirePermissions('accounts:read')
  @ApiOperation({
    summary: 'Returns an account, with its roles and permissions',
  })
  @ApiOkResponse({ standardSchema: accountDetailsDto })
  @ApiProblemResponse(400, ['request/invalid'])
  @ApiProblemResponse(404, ['account/not-found'])
  getAccount(
    @Param('id', { schema: idParam }) id: string,
  ): Promise<AccountDetailsDto> {
    return this.accounts.get(id);
  }
}
