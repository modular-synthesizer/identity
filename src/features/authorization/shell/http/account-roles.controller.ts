import {
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Put,
} from '@nestjs/common';
import { ApiNoContentResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '../../../../access-tokens/access-token.guard.js';
import { ApiProblemResponse } from '../../../../problem/problem.openapi.js';
import { AuthorizationService } from '../authorization.service.js';
import { idParam } from './authorization.dto.js';

@ApiTags('authorization')
@Controller('accounts/:id/roles')
export class AccountRolesController {
  constructor(
    @Inject(AuthorizationService)
    private readonly authorization: AuthorizationService,
  ) {}

  @Put(':roleId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions('roles:manage')
  @ApiOperation({
    summary: 'Gives a role to an account',
    description: 'Idempotent. The account gets it at its next token renewal.',
  })
  @ApiNoContentResponse({ description: 'Given.' })
  @ApiProblemResponse(400, ['request/invalid'])
  @ApiProblemResponse(404, ['account/not-found', 'role/not-found'])
  async assignRole(
    @Param('id', { schema: idParam }) accountId: string,
    @Param('roleId', { schema: idParam }) roleId: string,
  ): Promise<void> {
    await this.authorization.assignRole(accountId, roleId);
  }

  @Delete(':roleId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions('roles:manage')
  @ApiOperation({
    summary: 'Takes a role from an account',
    description:
      'Idempotent. The account loses it at its next token renewal, within 5 minutes.',
  })
  @ApiNoContentResponse({ description: 'Taken.' })
  @ApiProblemResponse(400, ['request/invalid'])
  @ApiProblemResponse(404, ['account/not-found', 'role/not-found'])
  @ApiProblemResponse(
    409,
    ['role/last-admin'],
    '`role/last-admin`: no account would hold `roles:manage` any more.',
  )
  async unassignRole(
    @Param('id', { schema: idParam }) accountId: string,
    @Param('roleId', { schema: idParam }) roleId: string,
  ): Promise<void> {
    await this.authorization.unassignRole(accountId, roleId);
  }
}
