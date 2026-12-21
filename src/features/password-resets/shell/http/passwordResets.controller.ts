import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ApiProblemResponse } from '../../../../problem/problem.openapi.js';
import {
  type SessionDto,
  sessionDto,
} from '../../../sessions/shell/http/session.dto.js';
import { PasswordResetsService } from '../passwordResets.service.js';
import {
  type CompleteResetDto,
  completeResetDto,
  type RequestResetDto,
  requestResetDto,
} from './passwordResets.dto.js';

@ApiTags('password-resets')
@Controller('password-resets')
export class PasswordResetsController {
  constructor(
    @Inject(PasswordResetsService)
    private readonly passwordResets: PasswordResetsService,
  ) {}

  /** Mails a reset code to the address, if it has an account. */
  @Post()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Starts a password reset',
    description:
      'Mails a reset code, valid 15 minutes, if an account uses the address; nothing ' +
      'otherwise. At most one mail a minute per account.',
  })
  @ApiNoContentResponse({
    description: 'Always, whether the email has an account or not.',
  })
  @ApiProblemResponse(400, ['request/invalid'])
  @ApiProblemResponse(
    503,
    ['mailer/unavailable'],
    '`mailer/unavailable`: nothing was saved, retry.',
  )
  async requestPasswordReset(
    @Body({ schema: requestResetDto }) body: RequestResetDto,
  ): Promise<void> {
    await this.passwordResets.request(body.email);
  }

  /** Sets the new password with the mailed code, and signs the user in. */
  @Post('completion')
  @ApiOperation({
    summary: 'Sets a new password with the mailed code',
    description:
      'The code allows 10 attempts. Every session of the account is closed, and a new ' +
      'one is opened. A refused password costs no attempt.',
  })
  @ApiCreatedResponse({ standardSchema: sessionDto })
  @ApiProblemResponse(400, [
    'request/invalid',
    'password-reset/invalid-code',
    'password-reset/code-expired',
    'password-reset/code-exhausted',
  ])
  completePasswordReset(
    @Body({ schema: completeResetDto }) body: CompleteResetDto,
  ): Promise<SessionDto> {
    return this.passwordResets.complete(body.email, body.code, body.password);
  }
}
