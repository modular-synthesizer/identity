// Drizzle tables of the service. Each table lives in the shell of the feature that owns
// it and is re-exported here, so that drizzle-kit and the typed database see them all.
export { accounts } from '../features/accounts/shell/db/accounts.table.js';
export {
  accountRoles,
  permissions,
  rolePermissions,
  roles,
} from '../features/authorization/shell/db/authorization.tables.js';
export { passwordResets } from '../features/password-resets/shell/db/passwordResets.table.js';
export { preRegistrations } from '../features/registrations/shell/db/preRegistrations.table.js';
export { sessions } from '../features/sessions/shell/db/sessions.table.js';
