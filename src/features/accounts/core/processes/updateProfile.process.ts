import type { Decision } from '../../../shared/core/data/Decision.type.js';
import { accept, refuse } from '../../../shared/core/data/Decision.type.js';
import type { Account } from '../data/Account.type.js';
import type { AccountsEffect } from '../data/Effect.type.js';
import type { Profile } from '../data/Profile.type.js';
import { storeProfile } from '../shared/profile.js';

export type UpdateProfileFct = (
  account: Account,
  changes: Partial<Profile>,
  /** Whether the requested username belongs to another account (case ignored). */
  conflicts: { usernameTaken: boolean },
  now: Date,
) => Decision<AccountsEffect, { account: Account }, 'username-taken'>;

/**
 * Applies the requested profile changes. Fields left out are kept; a request that
 * changes nothing has no effect. Changing only the case of one's own username is a change
 * like any other.
 */
export const updateProfile: UpdateProfileFct = (
  account,
  changes,
  conflicts,
  now,
) => {
  const changed = (Object.keys(changes) as (keyof Profile)[]).some(
    (field) =>
      changes[field] !== undefined && changes[field] !== account[field],
  );
  if (!changed) return accept({ account }, []);
  if (changes.username !== undefined && conflicts.usernameTaken) {
    return refuse('username-taken');
  }

  const profile = storeProfile({ username: account.username, ...changes });
  return accept({ account: { ...account, ...profile, updatedAt: now } }, [
    {
      type: 'accounts.account.updateProfile',
      id: account.id,
      profile,
      updatedAt: now,
    },
  ]);
};
