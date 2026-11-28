import {
  generateSecretToken,
  hashSecret,
  secretMatchesHash,
} from '../secrets.js';

describe('secrets', () => {
  it('generates opaque, URL-safe tokens of 256 bits, never twice the same', () => {
    const a = generateSecretToken();
    const b = generateSecretToken();

    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(a).not.toBe(b);
  });

  it('hashes deterministically, so a token can be looked up by its hash', () => {
    expect(hashSecret('abc')).toBe(hashSecret('abc'));
    expect(hashSecret('abc')).not.toBe(hashSecret('abd'));
    expect(hashSecret('abc')).toMatch(/^[0-9a-f]{64}$/);
  });

  it('compares a secret with a stored hash', () => {
    const stored = hashSecret('ABCD1234');

    expect(secretMatchesHash('ABCD1234', stored)).toBe(true);
    expect(secretMatchesHash('ABCD1235', stored)).toBe(false);
    expect(secretMatchesHash('ABCD1234', 'not-a-hash')).toBe(false);
  });
});
