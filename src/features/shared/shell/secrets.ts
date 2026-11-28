import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

/**
 * Opaque secrets (completion and session tokens, confirmation codes). Only their SHA-256
 * is stored: a fast hash is enough for high-entropy random values, and it lets a token be
 * looked up by its hash. Passwords, which are low-entropy, use argon2id instead.
 */

/** 256 random bits, base64url (43 characters). */
export function generateSecretToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashSecret(secret: string): string {
  return createHash('sha256').update(secret).digest('hex');
}

/** Constant-time comparison of a secret with a stored hash. */
export function secretMatchesHash(secret: string, storedHash: string): boolean {
  const expected = Buffer.from(storedHash, 'hex');
  const actual = createHash('sha256').update(secret).digest();
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
