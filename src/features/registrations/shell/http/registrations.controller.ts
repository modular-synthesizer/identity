import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ApiProblemResponse } from '../../../../problem/problem.openapi.js';
import { bearerToken } from '../../../shared/shell/http/bearer.js';
import { RegistrationsService } from '../registrations.service.js';
import {
  type CompleteDto,
  type CompletionDto,
  completeDto,
  completionDto,
  type ConfirmationDto,
  confirmationDto,
  type ConfirmDto,
  confirmDto,
  type PreRegisterDto,
  preRegisterDto,
} from './registrations.dto.js';

@ApiTags('registrations')
@Controller('registrations')
export class RegistrationsController {
  constructor(
    @Inject(RegistrationsService)
    private readonly registrations: RegistrationsService,
  ) {}

  /** Starts a registration: mails a confirmation code to the address. */
  @Post()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Starts a registration',
    description:
      'Mails a confirmation code to the address, or, if it already has an account, ' +
      'a mail saying so. At most one mail a minute per address.',
  })
  @ApiNoContentResponse({
    description: 'Always, whether the email is known or not.',
  })
  @ApiProblemResponse(400, ['request/invalid'])
  @ApiProblemResponse(
    503,
    ['mailer/unavailable'],
    '`mailer/unavailable`: nothing was saved, retry.',
  )
  async preRegister(
    @Body({ schema: preRegisterDto }) body: PreRegisterDto,
  ): Promise<void> {
    await this.registrations.preRegister(body.email);
  }

  /** Trades the mailed code for a completion token. */
  @Post('confirmation')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Confirms the email with the mailed code',
    description:
      'The code is valid 15 minutes and allows 10 attempts. Returns a completion token, valid 1 hour.',
  })
  @ApiOkResponse({ standardSchema: confirmationDto })
  @ApiProblemResponse(400, [
    'request/invalid',
    'registration/invalid-code',
    'registration/code-expired',
    'registration/code-exhausted',
  ])
  confirm(
    @Body({ schema: confirmDto }) body: ConfirmDto,
  ): Promise<ConfirmationDto> {
    return this.registrations.confirm(body.email, body.code);
  }

  /** Creates the account and signs the user in. */
  @Post('completion')
  @ApiBearerAuth('completionToken')
  @ApiOperation({
    summary: 'Creates the account and signs the user in',
    description:
      'Authenticated with the completion token. A refused completion leaves the token usable.',
  })
  @ApiCreatedResponse({ standardSchema: completionDto })
  @ApiProblemResponse(400, ['request/invalid'])
  @ApiProblemResponse(401, ['registration/invalid-completion-token'])
  @ApiProblemResponse(409, ['account/username-taken'])
  complete(
    @Headers('authorization') authorization: string | undefined,
    @Body({ schema: completeDto }) body: CompleteDto,
  ): Promise<CompletionDto> {
    return this.registrations.complete(bearerToken(authorization), body);
  }
}
