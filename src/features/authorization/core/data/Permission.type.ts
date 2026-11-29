/** A permission a service checks, named `<resource>:<action>`. Declared in the catalog. */
export type Permission = {
  id: string;
  name: string;
  description: string;
};

/** A permission as the catalog declares it, before it has an id. */
export type DeclaredPermission = Omit<Permission, 'id'>;
