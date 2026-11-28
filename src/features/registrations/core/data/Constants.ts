const MINUTE = 60_000;

/** How long a confirmation code can be used. */
export const CODE_VALIDITY_MS = 15 * MINUTE;

/** Wrong attempts allowed per code. Enforced from lot 3. */
export const CODE_ATTEMPTS = 10;

/** How long the completion token, obtained by confirming the code, can be used. */
export const COMPLETION_TOKEN_VALIDITY_MS = 60 * MINUTE;
