const MINUTE = 60_000;

/** How long a reset code can be used. */
export const CODE_VALIDITY_MS = 15 * MINUTE;

/** Minimum delay between two code mails to the same account. */
export const MAIL_COOLDOWN_MS = 60_000;

/** Attempts allowed per code; the last wrong one invalidates it. */
export const CODE_ATTEMPTS = 10;
