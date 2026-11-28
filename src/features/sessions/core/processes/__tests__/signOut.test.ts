import { signOut } from '../signOut.process.js';

describe('signOut', () => {
  it('deletes the current session', () => {
    expect(signOut({ id: 'ses-1' })).toEqual({
      ok: true,
      value: undefined,
      effects: [{ type: 'sessions.session.delete', id: 'ses-1' }],
    });
  });
});
