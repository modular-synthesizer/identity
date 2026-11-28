import type { RegistrationsEffect } from '../../../registrations/core/data/Effect.type.js';
import type { SessionsEffect } from '../../../sessions/core/data/Effect.type.js';

/** Maintenance only decides; each feature deletes in its own tables. */
export type MaintenanceEffect =
  | Extract<
      RegistrationsEffect,
      { type: 'registrations.preRegistration.purgeIdle' }
    >
  | Extract<SessionsEffect, { type: 'sessions.session.purgeExpired' }>;
