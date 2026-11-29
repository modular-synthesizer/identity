import { z } from 'zod';
import { passwordDto } from '../../../accounts/shell/http/account.dto.js';
import { emailInput } from '../../../shared/shell/http/email.dto.js';

export const accessTokenDto = z
  .object({
    accessToken: z
      .string()
      .describe(
        'JWT (EdDSA), to send as `Authorization: Bearer` to every route and service. ' +
          'Lives 5 minutes: renew it with the refresh token.',
      ),
    accessExpiresAt: z.iso.datetime(),
  })
  .meta({ id: 'AccessToken' });

export const sessionDto = accessTokenDto
  .extend({
    refreshToken: z
      .string()
      .describe(
        'Opaque, shown once: only its hash is stored. Only accepted by ' +
          '`POST /sessions/current/token`.',
      ),
    refreshExpiresAt: z.iso
      .datetime()
      .describe(
        'Pushed back to 7 days after each renewal, up to 30 days after sign-in.',
      ),
  })
  .meta({ id: 'Session' });

export const signInDto = z.strictObject({
  email: emailInput,
  /** Same bounds as at registration: longer passwords can't exist, shorter ones neither. */
  password: passwordDto,
});

export type AccessTokenDto = z.infer<typeof accessTokenDto>;
export type SessionDto = z.infer<typeof sessionDto>;
export type SignInDto = z.infer<typeof signInDto>;
