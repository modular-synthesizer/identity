import { revokeAll } from '../revokeAll.process.js';

describe('revokeAll', () => {
  it('deletes every session of the account', () => {
    expect(revokeAll({ id: 'ada' })).toEqual({
      ok: true,
      value: undefined,
      effects: [
        { type: 'sessions.session.deleteAllOfAccount', accountId: 'ada' },
      ],
    });
  });

  it('refuses an unknown account', () => {
    expect(revokeAll(undefined)).toEqual({
      ok: false,
      error: 'account-not-found',
      effects: [],
    });
  });
});
