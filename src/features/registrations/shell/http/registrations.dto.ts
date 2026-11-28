import { z } from 'zod';
import {
  accountDto,
  passwordDto,
  profileDto,
} from '../../../accounts/shell/http/account.dto.js';
import { sessionDto } from '../../../sessions/shell/http/session.dto.js';

export const preRegisterDto = z.strictObject({
  email: z.string().trim().pipe(z.email()),
});

export const confirmDto = z.strictObject({
  email: z.string().trim().pipe(z.email()),
  /** As shown in the mail (`XXXX-XXXX`); case and dashes don't matter. */
  code: z.string().min(1).max(32),
});

export const confirmationDto = z.object({
  /** To send as `Authorization: Bearer <completionToken>` on completion. */
  completionToken: z.string(),
  expiresAt: z.iso.datetime(),
});

export const completeDto = z.strictObject({
  ...profileDto.shape,
  password: passwordDto,
});

export const completionDto = sessionDto.extend({ account: accountDto });

export type PreRegisterDto = z.infer<typeof preRegisterDto>;
export type ConfirmDto = z.infer<typeof confirmDto>;
export type ConfirmationDto = z.infer<typeof confirmationDto>;
export type CompleteDto = z.infer<typeof completeDto>;
export type CompletionDto = z.infer<typeof completionDto>;
