/**
 * An access token lives 5 minutes: it is checked by every service without asking this one,
 * so it can't be revoked, and this is also the longest a withdrawn permission keeps working.
 */
export const ACCESS_TOKEN_TTL_SECONDS = 5 * 60;

/**
 * Claims of an access token decided by this service; the signer adds `iss` and `aud`,
 * which are configuration. No personal data: an intercepted or logged token reveals nothing
 * about its holder but an id.
 */
export type AccessClaims = {
  /** Id of the account. */
  sub: string;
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
  subject: { accountId: string; sessionId: string; permissions: string[] },
  jti: string,
  now: Date,
) => AccessClaims;

export const accessClaims: AccessClaimsFct = (
  { accountId, sessionId, permissions },
  jti,
  now,
) => {
  const iat = Math.floor(now.getTime() / 1000);
  return {
    sub: accountId,
    sid: sessionId,
    jti,
    permissions: [...new Set(permissions)].sort(),
    iat,
    exp: iat + ACCESS_TOKEN_TTL_SECONDS,
  };
};
