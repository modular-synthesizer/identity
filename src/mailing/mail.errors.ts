import { HttpStatus } from '@nestjs/common';
import { MailError } from '@nestjs/mail';
import { ProblemException } from '../problem/problem.exception.js';

export const mailerUnavailable = () =>
  new ProblemException(
    HttpStatus.SERVICE_UNAVAILABLE,
    'mailer/unavailable',
    'Mail could not be sent',
    { detail: 'Nothing was saved: try again in a moment.' },
  );

/** Sends a mail, turning any delivery failure into `503 mailer/unavailable`. */
export async function sendOrUnavailable(
  send: () => Promise<unknown>,
): Promise<void> {
  try {
    await send();
  } catch (error) {
    if (error instanceof MailError) throw mailerUnavailable();
    throw error;
  }
}
