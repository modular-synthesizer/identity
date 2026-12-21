import { Injectable } from '@nestjs/common';
import { html, type Mailable, type MailContent } from '@nestjs/mail';
import {
  MAIL_FOOTER,
  mailCode,
  mailLayout,
} from '../../../../mailing/layout.js';
import { formatCode } from '../../../shared/core/shared/confirmationCode.js';

export interface ResetCodeMailData {
  /** Canonical code (8 characters, no dash). */
  code: string;
  validityMinutes: number;
}

const IGNORE =
  "Si vous n'êtes pas à l'origine de cette demande, ignorez ce message : votre mot de passe reste inchangé.";

/** The reset code mail. No link: the code is typed in whatever app asked for it. */
@Injectable()
export class ResetCodeMail implements Mailable<ResetCodeMailData> {
  render({ code, validityMinutes }: ResetCodeMailData): MailContent {
    const shown = formatCode(code);
    const subject = `Votre code de réinitialisation Synple : ${shown}`;
    return {
      subject,
      text: [
        'Bonjour,',
        '',
        `Voici votre code de réinitialisation : ${shown}`,
        '',
        `Il est valable ${validityMinutes} minutes.`,
        IGNORE,
        '',
        '--',
        MAIL_FOOTER,
      ].join('\n'),
      html: mailLayout({
        title: subject,
        preheader: `Il est valable ${validityMinutes} minutes.`,
        body: html`<p style="margin: 0 0 16px">Bonjour,</p>
          <p style="margin: 0">
            Voici votre code de réinitialisation du mot de passe, à saisir dans
            l’application :
          </p>
          ${mailCode(shown)}
          <p style="margin: 0 0 16px">
            Il est valable ${validityMinutes} minutes.
          </p>
          <p style="margin: 0; color: #71717a">${IGNORE}</p>`,
      }),
    };
  }
}
