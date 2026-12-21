import type { Account } from './Account.type.js';
import type { StoredProfile } from './Profile.type.js';

export type AccountsEffect =
  | { type: 'accounts.account.create'; account: Account }
  | {
      type: 'accounts.account.updateProfile';
      id: string;
      profile: StoredProfile;
      updatedAt: Date;
    }
  | { type: 'accounts.account.registrationNoticeSent'; id: string; at: Date }
  | {
      type: 'accounts.account.updatePassword';
      id: string;
      passwordHash: string;
      updatedAt: Date;
    };
