import { z } from 'zod';
import { passwordDto } from '../../../accounts/shell/http/account.dto.js';

export const sessionDto = z.object({
  /** Bearer token, shown once: only its hash is stored. */
  token: z.string(),
  expiresAt: z.iso.datetime(),
});

export const signInDto = z.strictObject({
  email: z.string().trim().pipe(z.email()),
  /** Same bounds as at registration: longer passwords can't exist, shorter ones neither. */
  password: passwordDto,
});

export type SessionDto = z.infer<typeof sessionDto>;
export type SignInDto = z.infer<typeof signInDto>;
