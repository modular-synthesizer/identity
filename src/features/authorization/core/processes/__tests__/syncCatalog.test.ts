import { syncCatalog } from '../syncCatalog.process.js';

describe('syncCatalog', () => {
  const ids = ['new-1', 'new-2', 'new-3'];
  const tripsRead = { name: 'trips:read', description: 'Read the trips.' };
  const rolesManage = { name: 'roles:manage', description: 'Manage roles.' };

  it('adds the declared permissions that are not stored yet', () => {
    expect(syncCatalog([tripsRead, rolesManage], [], [], ids)).toEqual({
      ok: true,
      value: {
        added: ['trips:read', 'roles:manage'],
        described: [],
        removed: [],
      },
      effects: [
        {
          type: 'authorization.permission.create',
          permission: { id: 'new-1', ...tripsRead },
        },
        {
          type: 'authorization.permission.create',
          permission: { id: 'new-2', ...rolesManage },
        },
      ],
    });
  });

  it('updates changed descriptions and deletes what left the catalog', () => {
    const decision = syncCatalog(
      [{ ...tripsRead, description: 'Read every trip.' }],
      [
        { id: 'p-1', ...tripsRead },
        { id: 'p-2', name: 'stops:write', description: 'Write the stops.' },
      ],
      [],
      ids,
    );

    expect(decision).toEqual({
      ok: true,
      value: { added: [], described: ['trips:read'], removed: ['stops:write'] },
      effects: [
        {
          type: 'authorization.permission.describe',
          id: 'p-1',
          description: 'Read every trip.',
        },
        { type: 'authorization.permission.delete', id: 'p-2' },
      ],
    });
  });

  it('does nothing when the database already matches', () => {
    const decision = syncCatalog(
      [tripsRead],
      [{ id: 'p-1', ...tripsRead }],
      [],
      ids,
    );

    expect(decision).toMatchObject({ ok: true, effects: [] });
  });

  it('refuses to remove roles:manage while an account holds it', () => {
    expect(
      syncCatalog(
        [tripsRead],
        [{ id: 'p-1', ...rolesManage }],
        [{ accountId: 'ada', roleId: 'admin' }],
        ids,
      ),
    ).toEqual({ ok: false, error: 'last-admin', effects: [] });
  });

  it('refuses a malformed or duplicated name', () => {
    for (const name of [
      'trips',
      'Trips:read',
      'trips:*',
      'trips:read:all',
      'trips_x:read',
    ]) {
      expect(
        syncCatalog([{ name, description: '' }], [], [], ids),
      ).toMatchObject({ ok: false, error: 'invalid-permission-name' });
    }
    expect(syncCatalog([tripsRead, tripsRead], [], [], ids)).toMatchObject({
      ok: false,
      error: 'duplicate-permission',
    });
  });

  it('accepts kebab-case resources and actions', () => {
    expect(
      syncCatalog(
        [{ name: 'stop-areas:bulk-write', description: '' }],
        [],
        [],
        ids,
      ).ok,
    ).toBe(true);
  });
});
