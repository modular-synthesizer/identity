/**
 * A user account. Profile fields are plain properties (and typed columns in the shell):
 * adding one means adding it here, to the profile DTO and to the table.
 */
export type Account = {
  id: string;
  /** Normalised: see `normalizeEmail`. */
  email: string;
  /** As typed by the user, for display. */
  username: string;
  /** Lower-cased `username`: uniqueness ignores case. */
  usernameNormalized: string;
  /** argon2id, PHC string format. */
  passwordHash: string;
  /**
   * When a "you already have an account" notice was last mailed (someone tried to register
   * with this email): at most one per minute.
   */
  registrationNoticeSentAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};
