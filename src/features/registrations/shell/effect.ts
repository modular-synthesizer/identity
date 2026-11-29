import { Inject, Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { Mailer } from '@nestjs/mail';
import { and, eq, gt, lt, sql } from 'drizzle-orm';
import type { Database } from '../../../database/database.module.js';
import { runAuthorizationEffect } from '../../authorization/shell/effect.js';
import { runAccountsEffect } from '../../accounts/shell/effect.js';
import { runSessionsEffect } from '../../sessions/shell/effect.js';
import type { RegistrationsEffect } from '../core/data/Effect.type.js';
import { preRegistrations } from './db/preRegistrations.table.js';
import { registrationProblems } from './http/registration.errors.js';
import { sendOrUnavailable } from '../../../mailing/mail.errors.js';
import { AccountExistsMail } from './mail/accountExists.mail.js';
import { ConfirmationCodeMail } from './mail/confirmationCode.mail.js';

/** Deletes the abandoned pre-registrations. Reused by the nightly maintenance. */
export async function purgeIdlePreRegistrations(
  db: Database,
  lastCodeSentBefore: Date,
): Promise<void> {
  await db
    .delete(preRegistrations)
    .where(lt(preRegistrations.lastCodeSentAt, lastCodeSentBefore));
}

/** Runs the effects a registrations process decided. */
@Injectable()
export class RegistrationsEffects {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    @Inject(Mailer) private readonly mailer: Mailer,
  ) {}

  /**
   * Runs every effect, in order, in one transaction. Mail is sent inside it: if sending
   * fails, the database writes are rolled back.
   */
  runAll(effects: RegistrationsEffect[]): Promise<void> {
    return this.db.transaction(async (tx) => {
      for (const effect of effects) {
        await this.run(tx, effect);
      }
    });
  }

  private async run(tx: Database, effect: RegistrationsEffect): Promise<void> {
    switch (effect.type) {
      case 'registrations.preRegistration.create':
        await tx.insert(preRegistrations).values(effect.preRegistration);
        return;
      case 'registrations.preRegistration.confirm':
        await tx
          .update(preRegistrations)
          .set({
            completionTokenHash: effect.completionTokenHash,
            completionTokenExpiresAt: effect.completionTokenExpiresAt,
          })
          .where(eq(preRegistrations.id, effect.id));
        return;
      case 'registrations.preRegistration.consume': {
        const consumed = await tx
          .delete(preRegistrations)
          .where(
            and(
              eq(preRegistrations.id, effect.id),
              eq(
                preRegistrations.completionTokenHash,
                effect.completionTokenHash,
              ),
            ),
          )
          .returning({ id: preRegistrations.id });
        // Consumed by a concurrent request: abort, which rolls the transaction back.
        if (consumed.length === 0) {
          throw registrationProblems['invalid-completion-token']();
        }
        return;
      }
      case 'registrations.code.attemptFailed':
        // Decremented in SQL, so that concurrent attempts are all counted.
        await tx
          .update(preRegistrations)
          .set({
            codeAttemptsRemaining: sql`${preRegistrations.codeAttemptsRemaining} - 1`,
          })
          .where(
            and(
              eq(preRegistrations.id, effect.id),
              gt(preRegistrations.codeAttemptsRemaining, 0),
            ),
          );
        return;
      case 'registrations.preRegistration.purgeIdle':
        return purgeIdlePreRegistrations(tx, effect.lastCodeSentBefore);
      case 'registrations.preRegistration.restart':
        await tx
          .update(preRegistrations)
          .set({
            codeHash: effect.codeHash,
            codeExpiresAt: effect.codeExpiresAt,
            codeAttemptsRemaining: effect.codeAttemptsRemaining,
            lastCodeSentAt: effect.lastCodeSentAt,
            completionTokenHash: null,
            completionTokenExpiresAt: null,
          })
          .where(eq(preRegistrations.id, effect.id));
        return;
      case 'registrations.code.send':
        await sendOrUnavailable(() =>
          this.mailer.send(ConfirmationCodeMail, {
            to: effect.email,
            data: {
              code: effect.code,
              validityMinutes: effect.validityMinutes,
            },
          }),
        );
        return;
      case 'registrations.accountExists.send':
        await sendOrUnavailable(() =>
          this.mailer.send(AccountExistsMail, { to: effect.email }),
        );
        return;
      case 'accounts.account.create':
      case 'accounts.account.registrationNoticeSent':
        return runAccountsEffect(tx, effect);
      case 'sessions.session.create':
        return runSessionsEffect(tx, effect);
      case 'authorization.account.assignRole':
        return runAuthorizationEffect(tx, effect);
    }
  }
}
