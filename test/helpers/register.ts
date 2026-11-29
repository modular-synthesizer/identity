import type { TestApp } from './test-app.js';

const CODE_IN_MAIL = /\b([0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4})\b/;

export const A_PASSWORD = 'correct horse battery staple';

/** Mailed code of the last mail sent to `email`. */
export function codeSentTo(t: TestApp, email: string): string {
  const mail = t.mailbox.assertSent({ to: email });
  const match = mail.text?.match(CODE_IN_MAIL);
  if (!match)
    throw new Error(`no code in the mail sent to ${email}:\n${mail.text}`);
  return match[1];
}

/** Runs the whole registration through the API; returns the session opened on completion. */
export async function registerAccount(
  t: TestApp,
  {
    email,
    username,
    password = A_PASSWORD,
  }: { email: string; username: string; password?: string },
): Promise<{
  refreshToken: string;
  accessToken: string;
  account: { id: string; email: string; username: string };
}> {
  await t.inject({
    method: 'POST',
    url: '/registrations',
    payload: { email },
  });
  const confirmation = await t.inject({
    method: 'POST',
    url: '/registrations/confirmation',
    payload: { email, code: codeSentTo(t, email) },
  });
  const completion = await t.inject({
    method: 'POST',
    url: '/registrations/completion',
    headers: { authorization: `Bearer ${confirmation.json().completionToken}` },
    payload: { username, password },
  });
  if (completion.statusCode !== 201) {
    throw new Error(`registration of ${email} failed: ${completion.body}`);
  }
  return completion.json();
}
