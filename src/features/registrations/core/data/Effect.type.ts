import type { AuthorizationEffect } from '../../../authorization/core/data/Effect.type.js';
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
  /** A new code for a registration in progress: attempts reset, completion token dropped. */
  | {
      type: 'registrations.preRegistration.restart';
      id: string;
      codeHash: string;
      codeExpiresAt: Date;
      codeAttemptsRemaining: number;
      lastCodeSentAt: Date;
    }
  /** Deletes every pre-registration whose last code was sent before that date. */
  | {
      type: 'registrations.preRegistration.purgeIdle';
      lastCodeSentBefore: Date;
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
  /** Tells the owner of an account that someone tried to register with their email. */
  | { type: 'registrations.accountExists.send'; email: string }
  | AccountsEffect
  | Extract<AuthorizationEffect, { type: 'authorization.account.assignRole' }>
  | SessionsEffect;
