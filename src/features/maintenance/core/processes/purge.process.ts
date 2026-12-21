import type { Decision } from '../../../shared/core/data/Decision.type.js';
import { accept } from '../../../shared/core/data/Decision.type.js';
import { PRE_REGISTRATION_IDLE_MS } from '../data/Constants.js';
import type { MaintenanceEffect } from '../data/Effect.type.js';

export type PurgeFct = (now: Date) => Decision<MaintenanceEffect>;

/**
 * The nightly clean-up: personal data that serves no purpose any more is deleted.
 * - Pre-registrations whose last code was sent more than 7 days ago: their code expired
 *   after 15 minutes and any completion token an hour after confirmation.
 * - Password resets whose code expired (15 minutes after it was sent).
 * - Sessions past their expiry.
 */
export const purge: PurgeFct = (now) =>
  accept(undefined, [
    {
      type: 'registrations.preRegistration.purgeIdle',
      lastCodeSentBefore: new Date(now.getTime() - PRE_REGISTRATION_IDLE_MS),
    },
    { type: 'passwordResets.reset.purgeExpired', expiredAt: now },
    { type: 'sessions.session.purgeExpired', expiredAt: now },
  ]);
