/**
 * An access token lives 5 minutes: it is checked by every service without asking this one,
 * so it can't be revoked, and this is also the longest a withdrawn permission keeps working.
 */
export const ACCESS_TOKEN_TTL_SECONDS = 5 * 60;

/**
 * Claims of an access token decided by this service; the signer adds `iss` and `aud`,
 * which are configuration. Besides ids, only the username, which the application already
 * shows to other members: never the email.
 */
export type AccessClaims = {
  /** Id of the account. */
  sub: string;
  /**
   * Shown to other members, so not secret. Lets a service display and search accounts
   * without asking this one; a change reaches the services within 5 minutes.
   */
  username: string;
  /** Id of the session (refresh token) that issued it: signing out deletes it. */
  sid: string;
  /** Id of the token itself. */
  jti: string;
  /** Sorted, without duplicates. */
  permissions: string[];
  /** Seconds since the epoch. */
  iat: number;
  exp: number;
};

export type AccessClaimsFct = (
  subject: {
    accountId: string;
    username: string;
    sessionId: string;
    permissions: string[];
  },
  jti: string,
  now: Date,
) => AccessClaims;

export const accessClaims: AccessClaimsFct = (
  { accountId, username, sessionId, permissions },
  jti,
  now,
) => {
  const iat = Math.floor(now.getTime() / 1000);
  return {
    sub: accountId,
    username,
    sid: sessionId,
    jti,
    permissions: [...new Set(permissions)].sort(),
    iat,
    exp: iat + ACCESS_TOKEN_TTL_SECONDS,
  };
};
