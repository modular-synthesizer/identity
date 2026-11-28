import { Injectable } from '@nestjs/common';
import { html, type Mailable, type MailContent } from '@nestjs/mail';
import { MAIL_FOOTER, mailLayout } from '../../../../mailing/layout.js';

/**
 * Sent instead of a code when someone registers with the email of an existing account:
 * the API answers the same in both cases, only the owner of the address learns the truth.
 */
@Injectable()
export class AccountExistsMail implements Mailable<void> {
  render(): MailContent {
    const subject = 'Vous avez déjà un compte Synple';
    return {
      subject,
      text: [
        'Bonjour,',
        '',
        'Quelqu’un (sans doute vous) a demandé à créer un compte Synple avec cette adresse.',
        'Vous avez déjà un compte : connectez-vous simplement avec votre email et votre mot de passe.',
        '',
        "Si vous n'êtes pas à l'origine de cette demande, ignorez ce message : votre compte n'a pas changé.",
        '',
        '--',
        MAIL_FOOTER,
      ].join('\n'),
      html: mailLayout({
        title: subject,
        preheader: 'Connectez-vous avec votre email et votre mot de passe.',
        body: html`<p style="margin: 0 0 16px">Bonjour,</p>
          <p style="margin: 0 0 16px">
            Quelqu’un (sans doute vous) a demandé à créer un compte Synple avec
            cette adresse.
          </p>
          <p style="margin: 0 0 16px">
            <strong>Vous avez déjà un compte</strong> : connectez-vous
            simplement avec votre email et votre mot de passe.
          </p>
          <p style="margin: 0; color: #71717a">
            Si vous n'êtes pas à l'origine de cette demande, ignorez ce message
            : votre compte n'a pas changé.
          </p>`,
      }),
    };
  }
}
