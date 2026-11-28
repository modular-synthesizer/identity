/** A signed-in device. The bearer token itself is never stored, only its hash. */
export type Session = {
  id: string;
  accountId: string;
  tokenHash: string;
  createdAt: Date;
  lastUsedAt: Date;
  expiresAt: Date;
};
