/**
 * What a process returns: either the effects to run (and a value for the caller), or the
 * reason it refused. A process never runs an effect itself: the shell does. A process
 * that cannot refuse (`TError` left to `never`) always returns the accepted form.
 */
export type Decision<TEffect, TValue = void, TError extends string = never> =
  | Accepted<TEffect, TValue>
  | ([TError] extends [never] ? never : Refused<TError>);

export type Accepted<TEffect, TValue> = { ok: true; value: TValue; effects: TEffect[] };

export type Refused<TError extends string> = { ok: false; error: TError };

export const accept = <TEffect, TValue>(
  value: TValue,
  effects: TEffect[],
): Accepted<TEffect, TValue> => ({ ok: true, value, effects });

export const refuse = <TError extends string>(error: TError): Refused<TError> => ({
  ok: false,
  error,
});
