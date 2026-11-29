/**
 * The permission that administers the others. The system must never be left without an
 * account holding it: nobody could then administer the roles any more.
 */
export const ROLES_MANAGE = 'roles:manage';

/** The role the first-administrator script creates and gives. */
export const ADMIN_ROLE_NAME = 'admin';

/** `<resource>:<action>`, lower-case kebab-case, no wildcard. */
export const PERMISSION_NAME = /^[a-z][a-z0-9-]*:[a-z][a-z0-9-]*$/;

/** Same alphabet as a resource, 2 to 32 characters. */
export const ROLE_NAME = /^[a-z][a-z0-9-]{1,31}$/;
