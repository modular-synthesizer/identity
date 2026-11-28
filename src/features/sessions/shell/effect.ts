import type { Database } from '../../../database/database.module.js';
import type { SessionsEffect } from '../core/data/Effect.type.js';
import { sessions } from './db/sessions.table.js';

/** Runs a sessions effect, within the caller's transaction. */
export async function runSessionsEffect(db: Database, effect: SessionsEffect): Promise<void> {
  switch (effect.type) {
    case 'sessions.session.create':
      await db.insert(sessions).values(effect.session);
      return;
  }
}
