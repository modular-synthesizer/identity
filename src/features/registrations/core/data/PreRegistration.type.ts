/**
 * A registration in progress: at most one per email, deleted when the account is created.
 * Codes and tokens are only known by their hashes.
 */
export type PreRegistration = {
  id: string;
  /** Normalised: see `normalizeEmail`. */
  email: string;
  codeHash: string;
  codeExpiresAt: Date;
  codeAttemptsRemaining: number;
  lastCodeSentAt: Date;
  /** Set once the code is confirmed. */
  completionTokenHash: string | null;
  completionTokenExpiresAt: Date | null;
  createdAt: Date;
};
