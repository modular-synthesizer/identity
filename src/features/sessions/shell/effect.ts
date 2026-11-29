import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq, lte } from 'drizzle-orm';
import type { Database } from '../../../database/database.module.js';
import type { SessionsEffect } from '../core/data/Effect.type.js';
import { sessions } from './db/sessions.table.js';

/** Runs a sessions effect, within the caller's transaction. Reused by other features. */
export async function runSessionsEffect(
  db: Database,
  effect: SessionsEffect,
): Promise<void> {
  switch (effect.type) {
    case 'sessions.session.create':
      await db.insert(sessions).values(effect.session);
      return;
    case 'sessions.session.touch':
      await db
        .update(sessions)
        .set({ lastUsedAt: effect.lastUsedAt, expiresAt: effect.expiresAt })
        .where(eq(sessions.id, effect.id));
      return;
    case 'sessions.session.purgeExpired':
      await db
        .delete(sessions)
        .where(lte(sessions.expiresAt, effect.expiredAt));
      return;
    case 'sessions.session.delete':
      await db.delete(sessions).where(eq(sessions.id, effect.id));
      return;
    case 'sessions.session.deleteAllOfAccount':
      await db.delete(sessions).where(eq(sessions.accountId, effect.accountId));
      return;
  }
}

/** Runs the effects a sessions process decided, in order, in one transaction. */
@Injectable()
export class SessionsEffects {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  runAll(effects: SessionsEffect[]): Promise<void> {
    return this.db.transaction(async (tx) => {
      for (const effect of effects) {
        await runSessionsEffect(tx, effect);
      }
    });
  }
}
