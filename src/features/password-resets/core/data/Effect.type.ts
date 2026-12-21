import type { AccountsEffect } from '../../../accounts/core/data/Effect.type.js';
import type { SessionsEffect } from '../../../sessions/core/data/Effect.type.js';
import type { PasswordReset } from './PasswordReset.type.js';

export type PasswordResetsEffect =
  /** Creates the account's reset, or replaces the one in progress (one per account). */
  | { type: 'passwordResets.reset.save'; reset: PasswordReset }
  /**
   * Deletes the reset if its code is still this one: consuming it twice (two concurrent
   * completions) aborts the second.
   */
  | { type: 'passwordResets.reset.consume'; id: string; codeHash: string }
  /** Deletes every reset whose code expired at that date. */
  | { type: 'passwordResets.reset.purgeExpired'; expiredAt: Date }
  /** One attempt less on the current code (never below zero). */
  | { type: 'passwordResets.code.attemptFailed'; id: string }
  /** `code` is the clear code: the only effect that carries it, to put it in the mail. */
  | {
      type: 'passwordResets.code.send';
      email: string;
      code: string;
      validityMinutes: number;
    }
  /** Tells the owner the password changed. Sent after the commit; a failure is only logged. */
  | {
      type: 'passwordResets.passwordChanged.send';
      email: string;
      changedAt: Date;
    }
  | Extract<AccountsEffect, { type: 'accounts.account.updatePassword' }>
  | Extract<
      SessionsEffect,
      {
        type: 'sessions.session.create' | 'sessions.session.deleteAllOfAccount';
      }
    >;
