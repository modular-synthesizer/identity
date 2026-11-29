import { accessClaims } from '../accessToken.js';

describe('accessClaims', () => {
  const subject = {
    accountId: 'account-1',
    username: 'Ada_Lovelace',
    sessionId: 'session-1',
    permissions: ['trips:read', 'roles:manage', 'trips:read'],
  };

  it('identifies the account, the session and the token', () => {
    const claims = accessClaims(
      subject,
      'jti-1',
      new Date('2026-01-01T00:00:00Z'),
    );

    expect(claims).toMatchObject({
      sub: 'account-1',
      username: 'Ada_Lovelace',
      sid: 'session-1',
      jti: 'jti-1',
    });
  });

  it('lists the permissions sorted, without duplicates', () => {
    const claims = accessClaims(subject, 'jti-1', new Date());

    expect(claims.permissions).toEqual(['roles:manage', 'trips:read']);
  });

  it('expires 5 minutes after issue, in whole seconds', () => {
    const claims = accessClaims(
      subject,
      'jti-1',
      new Date('2026-01-01T00:00:00.999Z'),
    );

    expect(claims.iat).toBe(Date.parse('2026-01-01T00:00:00Z') / 1000);
    expect(claims.exp - claims.iat).toBe(300);
  });

  it('carries the username, and no other personal data', () => {
    expect(
      Object.keys(accessClaims(subject, 'jti-1', new Date())).sort(),
    ).toEqual(['exp', 'iat', 'jti', 'permissions', 'sid', 'sub', 'username']);
  });
});
