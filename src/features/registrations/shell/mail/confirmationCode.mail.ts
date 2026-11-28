import { Injectable } from '@nestjs/common';
import { html, type Mailable, type MailContent } from '@nestjs/mail';
import { formatCode } from '../../core/shared/confirmationCode.js';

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
    return {
      subject: `Votre code de confirmation Synple : ${shown}`,
      text: [
        'Bonjour,',
        '',
        `Voici votre code de confirmation : ${shown}`,
        '',
        `Il est valable ${validityMinutes} minutes.`,
        "Si vous n'êtes pas à l'origine de cette demande, ignorez ce message.",
      ].join('\n'),
      html: html`<p>Bonjour,</p>
        <p>Voici votre code de confirmation :</p>
        <p style="font-size: 24px; font-weight: bold; letter-spacing: 4px">
          ${shown}
        </p>
        <p>Il est valable ${validityMinutes} minutes.</p>
        <p>
          Si vous n'êtes pas à l'origine de cette demande, ignorez ce message.
        </p>`,
    };
  }
}
