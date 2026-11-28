import type { StoredProfile } from './Profile.type.js';

/** A user account: its profile, plus what the service needs to manage it. */
export type Account = StoredProfile & {
  id: string;
  /** Normalised: see `normalizeEmail`. */
  email: string;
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
