import type { Account } from './Account.type.js';

export type AccountsEffect = {
  type: 'accounts.account.create';
  account: Account;
};
