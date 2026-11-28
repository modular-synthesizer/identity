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
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ApiProblemResponse } from '../../../../problem/problem.openapi.js';
import type { Session } from '../../core/data/Session.type.js';
import { SessionsService } from '../sessions.service.js';
import {
  type SessionDto,
  sessionDto,
  type SignInDto,
  signInDto,
} from './session.dto.js';
import { CurrentSession, SessionGuard } from './session.guard.js';

@ApiTags('sessions')
@Controller('sessions')
export class SessionsController {
  constructor(
    @Inject(SessionsService) private readonly sessions: SessionsService,
  ) {}

  /** Signs in with an email and a password. */
  @Post()
  @ApiOperation({ summary: 'Signs in with an email and a password' })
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

  /** Signs out the current device: its token stops working at once. */
  @Delete('current')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(SessionGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Signs out the current device',
    description:
      'Its token stops working at once; other devices stay signed in.',
  })
  @ApiNoContentResponse({ description: 'Signed out.' })
  @ApiProblemResponse(401, ['session/unauthenticated'])
  async signOut(@CurrentSession() session: Session): Promise<void> {
    await this.sessions.signOut(session);
  }
}
