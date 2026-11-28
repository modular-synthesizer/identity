import { hash, verify } from '@node-rs/argon2';
import { randomBytes } from 'node:crypto';

/** `Algorithm.Argon2id`, inlined: the package exports it as an ambient const enum. */
const ARGON2ID_ALGORITHM = 2;

/**
 * argon2id with the OWASP minimum configuration: 19 MiB of memory, 2 iterations,
 * 1 degree of parallelism (OWASP Password Storage Cheat Sheet).
 */
const ARGON2ID = {
  algorithm: ARGON2ID_ALGORITHM,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
} as const;

export function hashPassword(password: string): Promise<string> {
  return hash(password, ARGON2ID);
}

export function verifyPassword(
  passwordHash: string,
  password: string,
): Promise<boolean> {
  return verify(passwordHash, password);
}

/** Hash of a random password, checked when the email is unknown: see `verifyPasswordOrDummy`. */
let dummyHash: Promise<string> | undefined;

/**
 * Verifies a password against an account's hash, or against a dummy hash when there is no
 * account, so that an unknown email takes as long to refuse as a wrong password.
 */
export async function verifyPasswordOrDummy(
  passwordHash: string | undefined,
  password: string,
): Promise<boolean> {
  if (passwordHash !== undefined) return verifyPassword(passwordHash, password);
  dummyHash ??= hashPassword(randomBytes(32).toString('base64url'));
  await verifyPassword(await dummyHash, password);
  return false;
}
