import { HttpStatus, Logger } from '@nestjs/common';
import { MailError } from '@nestjs/mail';
import { describeError } from '../logging/redact.js';
import { ProblemException } from '../problem/problem.exception.js';

const logger = new Logger('Mailing');

export const mailerUnavailable = () =>
  new ProblemException(
    HttpStatus.SERVICE_UNAVAILABLE,
    'mailer/unavailable',
    'Mail could not be sent',
    { detail: 'Nothing was saved: try again in a moment.' },
  );

/**
 * Sends a mail, turning any delivery failure into `503 mailer/unavailable`. The failure is
 * logged, addresses masked: the user only sees a 503, the operator needs the SMTP reply.
 */
export async function sendOrUnavailable(
  send: () => Promise<unknown>,
): Promise<void> {
  try {
    await send();
  } catch (error) {
    if (error instanceof MailError) {
      logger.warn(`Mail delivery failed: ${describeError(error)}`);
      throw mailerUnavailable();
    }
    throw error;
  }
}
