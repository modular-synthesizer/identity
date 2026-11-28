import { AccountExistsMail } from '../accountExists.mail.js';
import { ConfirmationCodeMail } from '../confirmationCode.mail.js';

describe('ConfirmationCodeMail', () => {
  const mail = new ConfirmationCodeMail().render({
    code: 'ABCD2345',
    validityMinutes: 15,
  });
  const body = String(mail.html);

  it('shows the code as typed in the app, in the subject and both bodies', () => {
    expect(mail.subject).toBe('Votre code de confirmation Synple : ABCD-2345');
    expect(mail.text).toContain('Voici votre code de confirmation : ABCD-2345');
    expect(body).toMatch(/letter-spacing: 4px"\s*>\s*ABCD-2345\s*<\/p>/);
  });

  it('states the validity and the footer in both bodies', () => {
    for (const content of [mail.text, body]) {
      expect(content).toContain('valable 15 minutes');
      expect(content).toContain('merci de ne pas y répondre');
    }
  });

  it('is a complete French HTML document', () => {
    expect(body).toMatch(/^<!doctype html>\s*<html lang="fr">/);
    expect(body).toContain(
      '<title>Votre code de confirmation Synple : ABCD-2345</title>',
    );
  });
});

describe('AccountExistsMail', () => {
  const mail = new AccountExistsMail().render();

  it('tells the owner to sign in, in both bodies, with the shared frame', () => {
    expect(mail.subject).toBe('Vous avez déjà un compte Synple');
    expect(mail.text).toContain('Vous avez déjà un compte');
    expect(String(mail.html)).toContain(
      '<strong>Vous avez déjà un compte</strong>',
    );
    expect(String(mail.html)).toMatch(/^<!doctype html>\s*<html lang="fr">/);
  });
});
