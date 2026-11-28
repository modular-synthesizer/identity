import { z } from 'zod';
import type { Account } from '../../core/data/Account.type.js';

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
