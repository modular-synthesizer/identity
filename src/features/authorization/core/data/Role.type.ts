/** A set of permissions given to accounts, administered at runtime. */
export type Role = {
  id: string;
  /** Unique, `^[a-z][a-z0-9-]{1,31}$`. */
  name: string;
  /** For display. */
  label: string;
  description: string | null;
  /** Given to every account created afterwards; changes nothing for existing ones. */
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
};
