import { Inject, Injectable, Logger } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { Mailer } from '@nestjs/mail';
import { and, eq, gt, lte, sql } from 'drizzle-orm';
import type { Database } from '../../../database/database.module.js';
import { describeError } from '../../../logging/redact.js';
import { sendOrUnavailable } from '../../../mailing/mail.errors.js';
import { runAccountsEffect } from '../../accounts/shell/effect.js';
import { runSessionsEffect } from '../../sessions/shell/effect.js';
import type { PasswordResetsEffect } from '../core/data/Effect.type.js';
import { passwordResets } from './db/passwordResets.table.js';
import { passwordResetProblems } from './http/passwordReset.errors.js';
import { PasswordChangedMail } from './mail/passwordChanged.mail.js';
import { ResetCodeMail } from './mail/resetCode.mail.js';

/** Deletes the resets whose code expired. Reused by the nightly maintenance. */
export async function purgeExpiredPasswordResets(
  db: Database,
  expiredAt: Date,
): Promise<void> {
  await db
    .delete(passwordResets)
    .where(lte(passwordResets.codeExpiresAt, expiredAt));
}

type Notice = Extract<
  PasswordResetsEffect,
  { type: 'passwordResets.passwordChanged.send' }
>;

const isNotice = (effect: PasswordResetsEffect): effect is Notice =>
  effect.type === 'passwordResets.passwordChanged.send';

/** Runs the effects a password-resets process decided. */
@Injectable()
export class PasswordResetsEffects {
  private readonly logger = new Logger('PasswordResets');

  constructor(
    @InjectDrizzle() private readonly db: Database,
    @Inject(Mailer) private readonly mailer: Mailer,
  ) {}

  /**
   * Runs every effect, in order, in one transaction. The code mail is sent inside it: if
   * sending fails, the database writes are rolled back. The "password changed" notice is
   * sent after the commit, and its failure is only logged: the reset stands.
   */
  async runAll(effects: PasswordResetsEffect[]): Promise<void> {
    await this.db.transaction(async (tx) => {
      for (const effect of effects) {
        if (!isNotice(effect)) await this.run(tx, effect);
      }
    });
    for (const notice of effects.filter(isNotice)) {
      await this.notify(notice);
    }
  }

  private async notify({ email, changedAt }: Notice): Promise<void> {
    try {
      await this.mailer.send(PasswordChangedMail, {
        to: email,
        data: { changedAt },
      });
    } catch (error) {
      this.logger.error(
        `Password changed notice not sent: ${describeError(error)}`,
      );
    }
  }

  private async run(
    tx: Database,
    effect: Exclude<PasswordResetsEffect, Notice>,
  ): Promise<void> {
    switch (effect.type) {
      case 'passwordResets.reset.save': {
        const { id, accountId, createdAt, ...code } = effect.reset;
        await tx
          .insert(passwordResets)
          .values({ id, accountId, createdAt, ...code })
          .onConflictDoUpdate({ target: passwordResets.accountId, set: code });
        return;
      }
      case 'passwordResets.reset.consume': {
        const consumed = await tx
          .delete(passwordResets)
          .where(
            and(
              eq(passwordResets.id, effect.id),
              eq(passwordResets.codeHash, effect.codeHash),
            ),
          )
          .returning({ id: passwordResets.id });
        // Consumed (or replaced) by a concurrent request: abort, rolling everything back.
        if (consumed.length === 0)
          throw passwordResetProblems['invalid-code']();
        return;
      }
      case 'passwordResets.reset.purgeExpired':
        return purgeExpiredPasswordResets(tx, effect.expiredAt);
      case 'passwordResets.code.attemptFailed':
        // Decremented in SQL, so that concurrent attempts are all counted.
        await tx
          .update(passwordResets)
          .set({
            codeAttemptsRemaining: sql`${passwordResets.codeAttemptsRemaining} - 1`,
          })
          .where(
            and(
              eq(passwordResets.id, effect.id),
              gt(passwordResets.codeAttemptsRemaining, 0),
            ),
          );
        return;
      case 'passwordResets.code.send':
        await sendOrUnavailable(() =>
          this.mailer.send(ResetCodeMail, {
            to: effect.email,
            data: {
              code: effect.code,
              validityMinutes: effect.validityMinutes,
            },
          }),
        );
        return;
      case 'accounts.account.updatePassword':
        return runAccountsEffect(tx, effect);
      case 'sessions.session.create':
      case 'sessions.session.deleteAllOfAccount':
        return runSessionsEffect(tx, effect);
    }
  }
}
