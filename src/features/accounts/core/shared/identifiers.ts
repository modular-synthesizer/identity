export type NormalizeFct = (raw: string) => string;

/** Emails are compared trimmed and lower-cased. */
export const normalizeEmail: NormalizeFct = (raw) => raw.trim().toLowerCase();

/** Usernames are shown as typed, but compared lower-cased. */
export const normalizeUsername: NormalizeFct = (raw) => raw.toLowerCase();
