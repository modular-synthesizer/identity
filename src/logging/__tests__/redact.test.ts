import { DrizzleQueryError } from 'drizzle-orm';
import { describeError, maskEmails } from '../redact.js';

describe('maskEmails', () => {
  it('keeps the first letter and the domain', () => {
    expect(maskEmails('vincent.c+test@mail.example.fr')).toBe(
      'v***@mail.example.fr',
    );
  });

  it('masks every address in a text and leaves the rest alone', () => {
    expect(maskEmails('to a@b.io, bob@c.com: rejected (550)')).toBe(
      'to a***@b.io, b***@c.com: rejected (550)',
    );
  });

  it('leaves texts without addresses unchanged', () => {
    expect(maskEmails('select 1 @ 2026-01-01')).toBe('select 1 @ 2026-01-01');
  });
});

describe('describeError', () => {
  it('drops the parameters of a failed query but keeps the query and its cause', () => {
    const cause = new Error(
      'duplicate key value violates unique constraint "accounts_email_unique"',
    );
    const error = new DrizzleQueryError(
      'insert into "accounts" ("email", "password_hash") values ($1, $2)',
      ['alice@example.com', '$argon2id$v=19$secret-hash'],
      cause,
    );

    const described = describeError(error);

    expect(described).toContain(
      'Failed query: insert into "accounts" ("email", "password_hash") values ($1, $2)',
    );
    expect(described).toContain(
      'Caused by: Error: duplicate key value violates unique constraint "accounts_email_unique"',
    );
    expect(described).not.toContain('alice');
    expect(described).not.toContain('argon2id');
  });

  it('keeps the stack frames and masks emails in the message', () => {
    const described = describeError(new Error('550 rejected bob@example.com'));

    expect(described).toMatch(
      /^Error: 550 rejected b\*\*\*@example\.com\n\s+at /,
    );
  });

  it('describes thrown non-errors', () => {
    expect(describeError('boom carol@example.com')).toBe(
      'boom c***@example.com',
    );
  });
});
