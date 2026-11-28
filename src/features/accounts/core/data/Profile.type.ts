/**
 * What the user chooses about themselves, at registration and in the profile edit.
 * A new profile field (say, a mastery level) is added here, to `profileDto` and as a
 * column of the accounts table: nothing else changes.
 */
export type Profile = {
  /** As typed by the user, for display. */
  username: string;
};

/** The profile as stored, with the fields derived from it. */
export type StoredProfile = Profile & {
  /** Lower-cased `username`: uniqueness ignores case. */
  usernameNormalized: string;
};
