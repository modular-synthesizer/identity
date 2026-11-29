import {
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  AccessTokenGuard,
  CurrentAuth,
} from '../../../../access-tokens/access-token.guard.js';
import type { AccessTokenSubject } from '../../../../access-tokens/access-tokens.js';
import { ApiProblemResponse } from '../../../../problem/problem.openapi.js';
import type { Session } from '../../core/data/Session.type.js';
import { SessionsService } from '../sessions.service.js';
import { CurrentSession, RefreshTokenGuard } from './refresh-token.guard.js';
import {
  type AccessTokenDto,
  accessTokenDto,
  type SessionDto,
  sessionDto,
  type SignInDto,
  signInDto,
} from './session.dto.js';

@ApiTags('sessions')
@Controller('sessions')
export class SessionsController {
  constructor(
    @Inject(SessionsService) private readonly sessions: SessionsService,
  ) {}

  /** Signs in with an email and a password. */
  @Post()
  @ApiOperation({
    summary: 'Signs in with an email and a password',
    description: 'Returns a refresh token and a first access token.',
  })
  @ApiCreatedResponse({ standardSchema: sessionDto })
  @ApiProblemResponse(400, ['request/invalid'])
  @ApiProblemResponse(
    401,
    ['session/invalid-credentials'],
    '`session/invalid-credentials`: the same for an unknown email and a wrong password.',
  )
  signIn(@Body({ schema: signInDto }) body: SignInDto): Promise<SessionDto> {
    return this.sessions.signIn(body.email, body.password);
  }

  /** Trades the refresh token for a new access token. */
  @Post('current/token')
  @HttpCode(HttpStatus.OK)
  @UseGuards(RefreshTokenGuard)
  @ApiBearerAuth('refreshToken')
  @ApiOperation({
    summary: 'Renews the access token',
    description:
      'Authenticated with the refresh token, the only route that accepts it. The new ' +
      'token carries the permissions the account holds now; the session is pushed back ' +
      'to 7 days, up to 30 days after sign-in.',
  })
  @ApiOkResponse({ standardSchema: accessTokenDto })
  @ApiProblemResponse(401, ['session/unauthenticated'])
  refresh(@CurrentSession() session: Session): Promise<AccessTokenDto> {
    return this.sessions.refresh(session);
  }

  /** Signs out the current device: its refresh token stops working at once. */
  @Delete('current')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(AccessTokenGuard)
  @ApiBearerAuth('accessToken')
  @ApiOperation({
    summary: 'Signs out the current device',
    description:
      'Deletes the session of the access token: its refresh token stops working at once, ' +
      'the access token itself expires within 5 minutes. Other devices stay signed in.',
  })
  @ApiNoContentResponse({ description: 'Signed out.' })
  @ApiProblemResponse(401, ['session/unauthenticated'])
  async signOut(@CurrentAuth() auth: AccessTokenSubject): Promise<void> {
    await this.sessions.signOut(auth.sessionId);
  }
}
