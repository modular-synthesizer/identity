import { PasswordChangedMail } from '../passwordChanged.mail.js';
import { ResetCodeMail } from '../resetCode.mail.js';

describe('ResetCodeMail', () => {
  const mail = new ResetCodeMail().render({
    code: 'ABCD2345',
    validityMinutes: 15,
  });
  const body = String(mail.html);

  it('shows the code as typed in the app, in the subject and both bodies', () => {
    expect(mail.subject).toBe(
      'Votre code de réinitialisation Synple : ABCD-2345',
    );
    expect(mail.text).toContain(
      'Voici votre code de réinitialisation : ABCD-2345',
    );
    expect(body).toMatch(/letter-spacing: 4px"\s*>\s*ABCD-2345\s*<\/p>/);
  });

  it('states the validity, that ignoring it keeps the password, and the footer', () => {
    for (const content of [mail.text, body]) {
      expect(content).toContain('valable 15 minutes');
      expect(content).toContain('votre mot de passe reste inchangé');
      expect(content).toContain('merci de ne pas y répondre');
    }
  });

  it('holds no link', () => {
    expect(body).not.toContain('href');
    expect(mail.text).not.toMatch(/https?:/);
  });
});

describe('PasswordChangedMail', () => {
  const mail = new PasswordChangedMail().render({
    changedAt: new Date('2026-01-01T12:00:00.000Z'),
  });
  const body = String(mail.html);

  it('says when the password changed, in Paris time, and that every session was closed', () => {
    expect(mail.subject).toBe('Votre mot de passe Synple a été modifié');
    for (const content of [mail.text, body]) {
      expect(content).toContain('le 1 janvier 2026 à 13:00');
      expect(content).toContain('toutes vos sessions ont été fermées');
    }
  });

  it('tells the owner what to do if it was not them, without a link', () => {
    for (const content of [mail.text, body]) {
      expect(content).toContain('nouvelle demande de réinitialisation');
    }
    expect(body).not.toContain('href');
    expect(body).toMatch(/^<!doctype html>\s*<html lang="fr">/);
  });
});
