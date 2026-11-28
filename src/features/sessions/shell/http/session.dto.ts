import { z } from 'zod';
import { passwordDto } from '../../../accounts/shell/http/account.dto.js';
import { emailInput } from '../../../shared/shell/http/email.dto.js';

export const sessionDto = z
  .object({
    token: z
      .string()
      .describe('Bearer token, shown once: only its hash is stored.'),
    expiresAt: z.iso
      .datetime()
      .describe(
        'Pushed back to 7 days after each use, up to 30 days after sign-in.',
      ),
  })
  .meta({ id: 'Session' });

export const signInDto = z.strictObject({
  email: emailInput,
  /** Same bounds as at registration: longer passwords can't exist, shorter ones neither. */
  password: passwordDto,
});

export type SessionDto = z.infer<typeof sessionDto>;
export type SignInDto = z.infer<typeof signInDto>;
