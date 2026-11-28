import { Module } from '@nestjs/common';
import { SessionsEffects } from './effect.js';
import { SessionGuard } from './http/session.guard.js';
import { SessionsController } from './http/sessions.controller.js';
import { SessionsService } from './sessions.service.js';

@Module({
  controllers: [SessionsController],
  providers: [SessionsService, SessionsEffects, SessionGuard],
  // Other features protect their routes with `SessionGuard`, which needs `SessionsService`.
  exports: [SessionsService, SessionGuard],
})
export class SessionsModule {}
