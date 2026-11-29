import { createRole, deleteRole, updateRole } from '../role.process.js';
import { aRole, NOW } from './fixtures.js';

const free = { nameTaken: false };

describe('createRole', () => {
  it('creates a role without permissions, not default unless asked', () => {
    const decision = createRole(
      { name: 'auditor', label: 'Auditor' },
      free,
      'role-1',
      NOW,
    );

    const role = {
      id: 'role-1',
      name: 'auditor',
      label: 'Auditor',
      description: null,
      isDefault: false,
      createdAt: NOW,
      updatedAt: NOW,
    };
    expect(decision).toEqual({
      ok: true,
      value: { role },
      effects: [{ type: 'authorization.role.create', role }],
    });
  });

  it('refuses a malformed name', () => {
    for (const name of ['a', 'Auditor', '1st', 'audi tor', 'a'.repeat(33)]) {
      expect(
        createRole({ name, label: 'x' }, free, 'role-1', NOW),
      ).toMatchObject({ ok: false, error: 'invalid-role-name' });
    }
  });

  it('refuses a name already taken', () => {
    expect(
      createRole(
        { name: 'auditor', label: 'x' },
        { nameTaken: true },
        'r',
        NOW,
      ),
    ).toMatchObject({ ok: false, error: 'role-name-taken' });
  });
});

describe('updateRole', () => {
  it('changes only the given fields', () => {
    const decision = updateRole(aRole(), { isDefault: true }, free, NOW);

    expect(decision).toEqual({
      ok: true,
      value: { role: aRole({ isDefault: true, updatedAt: NOW }) },
      effects: [
        {
          type: 'authorization.role.update',
          id: 'role-1',
          changes: { isDefault: true },
          updatedAt: NOW,
        },
      ],
    });
  });

  it('refuses an unknown role, a malformed or taken name', () => {
    expect(updateRole(undefined, {}, free, NOW)).toMatchObject({
      error: 'role-not-found',
    });
    expect(updateRole(aRole(), { name: 'X' }, free, NOW)).toMatchObject({
      error: 'invalid-role-name',
    });
    expect(
      updateRole(aRole(), { name: 'other' }, { nameTaken: true }, NOW),
    ).toMatchObject({ error: 'role-name-taken' });
  });
});

describe('deleteRole', () => {
  it('deletes the role', () => {
    expect(deleteRole(aRole(), [])).toEqual({
      ok: true,
      value: undefined,
      effects: [{ type: 'authorization.role.delete', id: 'role-1' }],
    });
  });

  it('refuses to delete the only role of the administrators', () => {
    expect(
      deleteRole(aRole(), [{ accountId: 'ada', roleId: 'role-1' }]),
    ).toMatchObject({ ok: false, error: 'last-admin' });
  });

  it('refuses an unknown role', () => {
    expect(deleteRole(undefined, [])).toMatchObject({
      error: 'role-not-found',
    });
  });
});
