/**
 * A password reset in progress: at most one per account, deleted when it succeeds. The
 * code is only known by its hash.
 */
export type PasswordReset = {
  id: string;
  accountId: string;
  codeHash: string;
  codeExpiresAt: Date;
  codeAttemptsRemaining: number;
  lastCodeSentAt: Date;
  createdAt: Date;
};
