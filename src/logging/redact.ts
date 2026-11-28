import { DrizzleQueryError } from 'drizzle-orm';

/** Local part and domain of anything that looks like an email address. */
const EMAIL =
  /([A-Za-z0-9._%+-])[A-Za-z0-9._%+-]*@([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,})/g;

/** `vincent@example.com` → `v***@example.com`: enough to tell users apart, not to reach them. */
export const maskEmails = (text: string): string =>
  text.replace(EMAIL, '$1***@$2');

/**
 * What to log about an unexpected error: its message, stack frames and causes, with
 * emails masked. Query parameters are dropped: a `DrizzleQueryError` puts them in its
 * message, and they hold emails, password hashes and token hashes.
 */
export function describeError(error: unknown): string {
  return maskEmails(describe(error, 0));
}

const MAX_CAUSES = 5;

function describe(error: unknown, depth: number): string {
  if (!(error instanceof Error)) return String(error);

  const message =
    error instanceof DrizzleQueryError
      ? `Failed query: ${error.query}`
      : error.message;
  const frames = (error.stack ?? '')
    .split('\n')
    .filter((line) => line.trimStart().startsWith('at '));
  const lines = [`${error.name}: ${message}`, ...frames];

  if (error.cause !== undefined && depth < MAX_CAUSES) {
    lines.push(`Caused by: ${describe(error.cause, depth + 1)}`);
  }
  return lines.join('\n');
}
