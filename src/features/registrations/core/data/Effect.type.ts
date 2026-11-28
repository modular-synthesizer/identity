import type { AccountsEffect } from '../../../accounts/core/data/Effect.type.js';
import type { SessionsEffect } from '../../../sessions/core/data/Effect.type.js';
import type { PreRegistration } from './PreRegistration.type.js';

export type RegistrationsEffect =
  | {
      type: 'registrations.preRegistration.create';
      preRegistration: PreRegistration;
    }
  | {
      type: 'registrations.preRegistration.confirm';
      id: string;
      completionTokenHash: string;
      completionTokenExpiresAt: Date;
    }
  /**
   * Deletes the pre-registration if its completion token is still this one: consuming it
   * twice (two concurrent completions) aborts the second.
   */
  | {
      type: 'registrations.preRegistration.consume';
      id: string;
      completionTokenHash: string;
    }
  /** One attempt less on the current code (never below zero). */
  | { type: 'registrations.code.attemptFailed'; id: string }
  /** `code` is the clear code: the only effect that carries it, to put it in the mail. */
  | {
      type: 'registrations.code.send';
      email: string;
      code: string;
      validityMinutes: number;
    }
  | AccountsEffect
  | SessionsEffect;
