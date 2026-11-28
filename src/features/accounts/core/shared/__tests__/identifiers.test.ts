import { normalizeEmail, normalizeUsername } from '../identifiers.js';

describe('normalizeEmail', () => {
  it('trims and lower-cases', () => {
    expect(normalizeEmail('  Ada@Example.TEST ')).toBe('ada@example.test');
  });
});

describe('normalizeUsername', () => {
  it('lower-cases, so that "Ada" and "ada" collide', () => {
    expect(normalizeUsername('Ada_Lovelace')).toBe('ada_lovelace');
  });
});
