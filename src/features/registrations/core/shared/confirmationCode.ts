/**
 * Confirmation codes (functional core). Randomness is an argument, so these functions
 * stay pure: the shell passes `crypto.randomBytes(CODE_RANDOM_BYTES)`.
 */

/** Crockford base32: no I, L, O or U, so `0`/`O` and `1`/`I`/`L` can't be confused. */
export const CODE_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

export const CODE_LENGTH = 8;

/** One byte per character: 256 is a multiple of 32, so `byte % 32` is uniform. */
export const CODE_RANDOM_BYTES = CODE_LENGTH;

/** A canonical code: 8 characters of the alphabet, no dash. */
export function generateCode(random: Uint8Array): string {
  if (random.length !== CODE_RANDOM_BYTES) {
    throw new RangeError(
      `expected ${CODE_RANDOM_BYTES} random bytes, got ${random.length}`,
    );
  }
  return Array.from(
    random,
    (byte) => CODE_ALPHABET[byte % CODE_ALPHABET.length],
  ).join('');
}

/** How a code is shown to the user: `XXXX-XXXX`. */
export function formatCode(code: string): string {
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

/** Turns what the user typed back into a canonical code: case and dashes don't matter. */
export function normalizeCodeInput(input: string): string {
  return input.trim().replaceAll('-', '').toUpperCase();
}
