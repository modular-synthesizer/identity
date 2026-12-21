import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import type { Database } from '../../../database/database.module.js';
import { purgeExpiredPasswordResets } from '../../password-resets/shell/effect.js';
import { purgeIdlePreRegistrations } from '../../registrations/shell/effect.js';
import { runSessionsEffect } from '../../sessions/shell/effect.js';
import type { MaintenanceEffect } from '../core/data/Effect.type.js';

/** Runs maintenance effects, each by the feature that owns the data, in one transaction. */
@Injectable()
export class MaintenanceEffects {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  runAll(effects: MaintenanceEffect[]): Promise<void> {
    return this.db.transaction(async (tx) => {
      for (const effect of effects) {
        switch (effect.type) {
          case 'registrations.preRegistration.purgeIdle':
            await purgeIdlePreRegistrations(tx, effect.lastCodeSentBefore);
            break;
          case 'passwordResets.reset.purgeExpired':
            await purgeExpiredPasswordResets(tx, effect.expiredAt);
            break;
          case 'sessions.session.purgeExpired':
            await runSessionsEffect(tx, effect);
            break;
        }
      }
    });
  }
}
