/**
 * Whether `error` is a unique-constraint violation (SQLSTATE 23505) on `constraint`.
 * Drizzle wraps driver errors: the driver's error, with `code` and `constraint`, is in
 * `cause` (node-postgres and PGlite alike).
 */
export function isUniqueViolation(error: unknown, constraint: string): boolean {
  const driverError = (error as { cause?: unknown })?.cause ?? error;
  const { code, constraint: name } = (driverError ?? {}) as {
    code?: string;
    constraint?: string;
  };
  return code === '23505' && name === constraint;
}
