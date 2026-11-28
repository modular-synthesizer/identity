import {
  CODE_ALPHABET,
  CODE_RANDOM_BYTES,
  formatCode,
  generateCode,
  normalizeCodeInput,
} from '../confirmationCode.js';

describe('confirmation code', () => {
  it('uses the Crockford base32 alphabet, without I, L, O and U', () => {
    expect(CODE_ALPHABET).toBe('0123456789ABCDEFGHJKMNPQRSTVWXYZ');
    expect(CODE_ALPHABET).toHaveLength(32);
  });

  it('turns 8 random bytes into 8 characters, one per byte', () => {
    expect(CODE_RANDOM_BYTES).toBe(8);
    expect(generateCode(new Uint8Array(8).fill(0))).toBe('00000000');
    expect(generateCode(new Uint8Array(8).fill(255))).toBe('ZZZZZZZZ');
    expect(generateCode(Uint8Array.from([0, 1, 2, 3, 28, 29, 30, 31]))).toBe(
      '0123WXYZ',
    );
  });

  it('keeps every character equally likely (256 is a multiple of 32)', () => {
    expect(
      generateCode(Uint8Array.from([32, 33, 34, 35, 60, 61, 62, 63])),
    ).toBe('0123WXYZ');
  });

  it('refuses a random source of the wrong size', () => {
    expect(() => generateCode(new Uint8Array(7))).toThrow();
  });

  it('is shown as two groups of four', () => {
    expect(formatCode('ABCD1234')).toBe('ABCD-1234');
  });

  it('normalises what the user typed: case, dashes and surrounding spaces', () => {
    expect(normalizeCodeInput(' abcd-1234 ')).toBe('ABCD1234');
    expect(normalizeCodeInput('ABCD1234')).toBe('ABCD1234');
  });
});
