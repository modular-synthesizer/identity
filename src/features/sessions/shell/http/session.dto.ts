import { z } from 'zod';

export const sessionDto = z.object({
  /** Bearer token, shown once: only its hash is stored. */
  token: z.string(),
  expiresAt: z.iso.datetime(),
});

export type SessionDto = z.infer<typeof sessionDto>;
