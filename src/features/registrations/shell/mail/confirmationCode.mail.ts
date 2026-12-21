import { Injectable } from '@nestjs/common';
import { html, type Mailable, type MailContent } from '@nestjs/mail';
import {
  MAIL_FOOTER,
  mailCode,
  mailLayout,
} from '../../../../mailing/layout.js';
import { formatCode } from '../../../shared/core/shared/confirmationCode.js';

export interface ConfirmationCodeMailData {
  /** Canonical code (8 characters, no dash). */
  code: string;
  validityMinutes: number;
}

/**
 * The code mail. Written with the escaping `html` template rather than template files,
 * so no asset has to be copied next to the compiled code (Vercel bundles the function).
 */
@Injectable()
export class ConfirmationCodeMail implements Mailable<ConfirmationCodeMailData> {
  render({ code, validityMinutes }: ConfirmationCodeMailData): MailContent {
    const shown = formatCode(code);
    const subject = `Votre code de confirmation Synple : ${shown}`;
    return {
      subject,
      text: [
        'Bonjour,',
        '',
        `Voici votre code de confirmation : ${shown}`,
        '',
        `Il est valable ${validityMinutes} minutes.`,
        "Si vous n'êtes pas à l'origine de cette demande, ignorez ce message.",
        '',
        '--',
        MAIL_FOOTER,
      ].join('\n'),
      html: mailLayout({
        title: subject,
        preheader: `Il est valable ${validityMinutes} minutes.`,
        body: html`<p style="margin: 0 0 16px">Bonjour,</p>
          <p style="margin: 0">
            Voici votre code de confirmation, à saisir dans l’application :
          </p>
          ${mailCode(shown)}
          <p style="margin: 0 0 16px">
            Il est valable ${validityMinutes} minutes.
          </p>
          <p style="margin: 0; color: #71717a">
            Si vous n'êtes pas à l'origine de cette demande, ignorez ce message.
          </p>`,
      }),
    };
  }
}
