import { Global, Module } from '@nestjs/common';
import { AccessTokenGuard } from './access-token.guard.js';
import { AccessTokens } from './access-tokens.js';
import { JwksController } from './jwks.controller.js';

/** Access tokens (JWT): signing, verification, and the guard every feature uses. */
@Global()
@Module({
  controllers: [JwksController],
  providers: [AccessTokens, AccessTokenGuard],
  exports: [AccessTokens, AccessTokenGuard],
})
export class AccessTokensModule {}
