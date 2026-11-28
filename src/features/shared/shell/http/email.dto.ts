import { z } from 'zod';

/**
 * An email typed by the user: surrounding spaces are dropped before validation. The
 * `format` is restated because a pipe documents its input, a plain string.
 */
export const emailInput = z
  .string()
  .trim()
  .pipe(z.email())
  .meta({ format: 'email' });
