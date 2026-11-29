import {
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
} from '@nestjs/common';
import { ApiNoContentResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '../../../../access-tokens/access-token.guard.js';
import { ApiProblemResponse } from '../../../../problem/problem.openapi.js';
import { idParam } from '../../../authorization/shell/http/authorization.dto.js';
import { SessionsService } from '../sessions.service.js';

@ApiTags('sessions')
@Controller('accounts/:id/sessions')
export class AccountSessionsController {
  constructor(
    @Inject(SessionsService) private readonly sessions: SessionsService,
  ) {}

  /** Signs an account out of every device. */
  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions('sessions:revoke')
  @ApiOperation({
    summary: 'Signs an account out of every device',
    description:
      'No refresh token of the account works any more; its access tokens expire within ' +
      '5 minutes.',
  })
  @ApiNoContentResponse({ description: 'Signed out.' })
  @ApiProblemResponse(400, ['request/invalid'])
  @ApiProblemResponse(404, ['account/not-found'])
  async revokeSessions(
    @Param('id', { schema: idParam }) accountId: string,
  ): Promise<void> {
    await this.sessions.revokeAll(accountId);
  }
}
