import { Injectable } from '@nestjs/common';
import { html, type Mailable, type MailContent } from '@nestjs/mail';

/**
 * Sent instead of a code when someone registers with the email of an existing account:
 * the API answers the same in both cases, only the owner of the address learns the truth.
 */
@Injectable()
export class AccountExistsMail implements Mailable<void> {
  render(): MailContent {
    return {
      subject: 'Vous avez déjà un compte Synple',
      text: [
        'Bonjour,',
        '',
        'Quelqu’un (sans doute vous) a demandé à créer un compte Synple avec cette adresse.',
        'Vous avez déjà un compte : connectez-vous simplement avec votre email et votre mot de passe.',
        '',
        "Si vous n'êtes pas à l'origine de cette demande, ignorez ce message : votre compte n'a pas changé.",
      ].join('\n'),
      html: html`<p>Bonjour,</p>
        <p>
          Quelqu’un (sans doute vous) a demandé à créer un compte Synple avec
          cette adresse.
        </p>
        <p>
          Vous avez déjà un compte : connectez-vous simplement avec votre email
          et votre mot de passe.
        </p>
        <p>
          Si vous n'êtes pas à l'origine de cette demande, ignorez ce message :
          votre compte n'a pas changé.
        </p>`,
    };
  }
}
