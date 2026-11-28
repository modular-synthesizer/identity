const MINUTE = 60_000;

/** How long a confirmation code can be used. */
export const CODE_VALIDITY_MS = 15 * MINUTE;

/** Minimum delay between two mails to the same address (code or notice). */
export const MAIL_COOLDOWN_MS = 60_000;

/** Attempts allowed per code; the last wrong one invalidates it. */
export const CODE_ATTEMPTS = 10;

/** How long the completion token, obtained by confirming the code, can be used. */
export const COMPLETION_TOKEN_VALIDITY_MS = 60 * MINUTE;
