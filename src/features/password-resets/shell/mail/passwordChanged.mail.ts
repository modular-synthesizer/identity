import { Injectable } from '@nestjs/common';
import { html, type Mailable, type MailContent } from '@nestjs/mail';
import { MAIL_FOOTER, mailLayout } from '../../../../mailing/layout.js';

export interface PasswordChangedMailData {
  changedAt: Date;
}

/** Users are in France: the time is shown in Paris time. */
const DATE_TIME = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'long',
  timeStyle: 'short',
  timeZone: 'Europe/Paris',
});

const NOT_YOU =
  "Si vous n'êtes pas à l'origine de ce changement, faites tout de suite une nouvelle demande de réinitialisation.";

/** Tells the owner their password was reset. No link, like every other mail. */
@Injectable()
export class PasswordChangedMail implements Mailable<PasswordChangedMailData> {
  render({ changedAt }: PasswordChangedMailData): MailContent {
    const subject = 'Votre mot de passe Synple a été modifié';
    const when = `le ${DATE_TIME.format(changedAt)}`;
    const changed = `Votre mot de passe a été modifié ${when}, et toutes vos sessions ont été fermées.`;
    return {
      subject,
      text: ['Bonjour,', '', changed, '', NOT_YOU, '', '--', MAIL_FOOTER].join(
        '\n',
      ),
      html: mailLayout({
        title: subject,
        preheader: changed,
        body: html`<p style="margin: 0 0 16px">Bonjour,</p>
          <p style="margin: 0 0 16px">${changed}</p>
          <p style="margin: 0"><strong>${NOT_YOU}</strong></p>`,
      }),
    };
  }
}
