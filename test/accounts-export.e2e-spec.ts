import { exportAccounts } from '../src/features/accounts/shell/export.js';
import { registerAccount } from './helpers/register.js';
import { createTestApp, type TestApp } from './helpers/test-app.js';

describe('accounts: export for the Ruby API', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
  });

  afterAll(async () => {
    await t.close();
  });

  it('lists every account, oldest first, with its id and email', async () => {
    const ada = await registerAccount(t, {
      email: 'ada@example.test',
      username: 'Ada',
    });
    t.clock.advance(1000);
    const grace = await registerAccount(t, {
      email: 'grace@example.test',
      username: 'Grace',
    });

    expect(await exportAccounts(t.db)).toEqual([
      { sub: ada.account.id, email: 'ada@example.test' },
      { sub: grace.account.id, email: 'grace@example.test' },
    ]);
  });
});
