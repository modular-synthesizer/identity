import { isAuthorized } from '../internal.guard.js';

const secret = 'a'.repeat(32);

describe('isAuthorized', () => {
  it('accepts the bearer secret', () => {
    expect(isAuthorized(`Bearer ${secret}`, secret)).toBe(true);
  });

  it('refuses a wrong secret, a missing scheme or a missing header', () => {
    expect(isAuthorized('Bearer nope', secret)).toBe(false);
    expect(isAuthorized(secret, secret)).toBe(false);
    expect(isAuthorized(undefined, secret)).toBe(false);
  });

  it('refuses everything when no secret is configured', () => {
    expect(isAuthorized('Bearer ', undefined)).toBe(false);
    expect(isAuthorized('Bearer undefined', undefined)).toBe(false);
  });
});
