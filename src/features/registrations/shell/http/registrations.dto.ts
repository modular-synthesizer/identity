import { z } from 'zod';
import {
  accountDto,
  passwordDto,
  profileDto,
} from '../../../accounts/shell/http/account.dto.js';
import { sessionDto } from '../../../sessions/shell/http/session.dto.js';
import { emailInput } from '../../../shared/shell/http/email.dto.js';

export const preRegisterDto = z.strictObject({
  email: emailInput,
});

export const confirmDto = z.strictObject({
  email: emailInput,
  code: z
    .string()
    .min(1)
    .max(32)
    .describe(
      'As shown in the mail (`XXXX-XXXX`); case and dashes do not matter.',
    ),
});

export const confirmationDto = z
  .object({
    completionToken: z
      .string()
      .describe(
        'To send as `Authorization: Bearer <completionToken>` on completion. Single use.',
      ),
    expiresAt: z.iso.datetime(),
  })
  .meta({ id: 'Confirmation' });

export const completeDto = z.strictObject({
  ...profileDto.shape,
  password: passwordDto,
});

/** The session opened by the completion, its first access token, and the account created. */
export const completionDto = sessionDto
  .extend({ account: accountDto })
  .meta({ id: 'Completion' });

export type PreRegisterDto = z.infer<typeof preRegisterDto>;
export type ConfirmDto = z.infer<typeof confirmDto>;
export type ConfirmationDto = z.infer<typeof confirmationDto>;
export type CompleteDto = z.infer<typeof completeDto>;
export type CompletionDto = z.infer<typeof completionDto>;
