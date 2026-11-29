import { z } from 'zod';
import type { Account } from '../../core/data/Account.type.js';
import { roleRefDto } from '../../../authorization/shell/http/authorization.dto.js';

/** An account as the API exposes it: never its password hash. */
export const accountDto = z
  .object({
    id: z.uuid(),
    email: z.email(),
    username: z.string(),
    createdAt: z.iso.datetime(),
  })
  .meta({ id: 'Account' });

export type AccountDto = z.infer<typeof accountDto>;

/** An account with its rights: the profile, the roles, and the permissions they grant. */
export const accountDetailsDto = accountDto
  .extend({
    roles: z.array(roleRefDto),
    permissions: z
      .array(z.string())
      .describe(
        'Held now, sorted. The access token carries the ones held at its issue.',
      ),
  })
  .meta({ id: 'AccountDetails' });

export const accountSummaryDto = accountDto
  .extend({ roles: z.array(roleRefDto) })
  .meta({ id: 'AccountSummary' });

export const accountPageDto = z
  .object({
    items: z.array(accountSummaryDto),
    nextCursor: z
      .string()
      .nullable()
      .describe(
        'To pass as `cursor` for the next page; `null` on the last one.',
      ),
  })
  .meta({ id: 'AccountPage' });

export const listAccountsQuery = z.strictObject({
  q: z
    .string()
    .trim()
    .min(1)
    .max(254)
    .optional()
    .describe('Start of the email or of the username; case ignored.'),
  cursor: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export type AccountDetailsDto = z.infer<typeof accountDetailsDto>;
export type AccountSummaryDto = z.infer<typeof accountSummaryDto>;
export type AccountPageDto = z.infer<typeof accountPageDto>;
export type ListAccountsQuery = z.infer<typeof listAccountsQuery>;

/**
 * The profile chosen by the user (`Profile` in the core). Every future profile field is
 * added here, to `Profile` and to the table: this schema validates requests and documents them.
 */
export const profileDto = z.object({
  username: z
    .string()
    .regex(/^[a-zA-Z0-9_-]{3,32}$/, '3 to 32 letters, digits, "_" or "-"'),
});

/** Profile edit: any subset of the profile; email and password can't be changed here. */
export const updateProfileDto = z.strictObject(profileDto.partial().shape);

export type UpdateProfileDto = z.infer<typeof updateProfileDto>;

export const passwordDto = z.string().min(15).max(128);

export const toAccountDto = (account: Account): AccountDto => ({
  id: account.id,
  email: account.email,
  username: account.username,
  createdAt: account.createdAt.toISOString(),
});
