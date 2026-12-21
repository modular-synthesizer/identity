import { z } from 'zod';
import { passwordDto } from '../../../accounts/shell/http/account.dto.js';
import { emailInput } from '../../../shared/shell/http/email.dto.js';

export const requestResetDto = z.strictObject({
  email: emailInput,
});

export const completeResetDto = z.strictObject({
  email: emailInput,
  code: z
    .string()
    .min(1)
    .max(32)
    .describe(
      'As shown in the mail (`XXXX-XXXX`); case and dashes do not matter.',
    ),
  /** Same bounds as at registration. */
  password: passwordDto,
});

export type RequestResetDto = z.infer<typeof requestResetDto>;
export type CompleteResetDto = z.infer<typeof completeResetDto>;
