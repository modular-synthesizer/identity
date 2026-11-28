import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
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
  constructor(private readonly registrations: RegistrationsService) {}

  /** Starts a registration: mails a confirmation code to the address. */
  @Post()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({
    description: 'Always, whether the email is known or not.',
  })
  @ApiBadRequestResponse({ description: '`request/invalid`' })
  @ApiServiceUnavailableResponse({
    description: '`mailer/unavailable`: nothing was saved, retry.',
  })
  async preRegister(
    @Body({ schema: preRegisterDto }) body: PreRegisterDto,
  ): Promise<void> {
    await this.registrations.preRegister(body.email);
  }

  /** Trades the mailed code for a completion token. */
  @Post('confirmation')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ standardSchema: confirmationDto })
  @ApiBadRequestResponse({
    description:
      '`request/invalid`, `registration/invalid-code`, `registration/code-expired`, `registration/code-exhausted`',
  })
  confirm(
    @Body({ schema: confirmDto }) body: ConfirmDto,
  ): Promise<ConfirmationDto> {
    return this.registrations.confirm(body.email, body.code);
  }

  /** Creates the account and signs the user in. */
  @Post('completion')
  @ApiBearerAuth()
  @ApiCreatedResponse({ standardSchema: completionDto })
  @ApiBadRequestResponse({ description: '`request/invalid`' })
  @ApiUnauthorizedResponse({
    description: '`registration/invalid-completion-token`',
  })
  @ApiConflictResponse({ description: '`account/username-taken`' })
  complete(
    @Headers('authorization') authorization: string | undefined,
    @Body({ schema: completeDto }) body: CompleteDto,
  ): Promise<CompletionDto> {
    return this.registrations.complete(bearerToken(authorization), body);
  }
}
