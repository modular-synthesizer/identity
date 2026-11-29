import { Module } from '@nestjs/common';
import { AccessTokenIssuer } from './access-token.issuer.js';
import { SessionsEffects } from './effect.js';
import { AccountSessionsController } from './http/account-sessions.controller.js';
import { RefreshTokenGuard } from './http/refresh-token.guard.js';
import { SessionsController } from './http/sessions.controller.js';
import { SessionsService } from './sessions.service.js';

@Module({
  controllers: [SessionsController, AccountSessionsController],
  providers: [
    SessionsService,
    SessionsEffects,
    RefreshTokenGuard,
    AccessTokenIssuer,
  ],
  // The completion opens a session too, and hands out its access token.
  exports: [AccessTokenIssuer],
})
export class SessionsModule {}
