import {
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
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
  constructor(private readonly sessions: SessionsService) {}

  /** Signs in with an email and a password. */
  @Post()
  @ApiCreatedResponse({ standardSchema: sessionDto })
  @ApiBadRequestResponse({ description: '`request/invalid`' })
  @ApiUnauthorizedResponse({ description: '`session/invalid-credentials`' })
  signIn(@Body({ schema: signInDto }) body: SignInDto): Promise<SessionDto> {
    return this.sessions.signIn(body.email, body.password);
  }

  /** Signs out the current device: its token stops working at once. */
  @Delete('current')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(SessionGuard)
  @ApiBearerAuth()
  @ApiNoContentResponse()
  @ApiUnauthorizedResponse({ description: '`session/unauthenticated`' })
  async signOut(@CurrentSession() session: Session): Promise<void> {
    await this.sessions.signOut(session);
  }
}
