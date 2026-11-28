/**
 * What a process returns: either the effects to run (and a value for the caller), or the
 * reason it refused. A refusal may still carry effects that must be kept (a failed attempt
 * is counted even though the answer is an error). A process never runs an effect itself:
 * the shell does. A process that cannot refuse (`TError` left to `never`) always returns
 * the accepted form.
 */
export type Decision<TEffect, TValue = void, TError extends string = never> =
  | Accepted<TEffect, TValue>
  | ([TError] extends [never] ? never : Refused<TEffect, TError>);

export type Accepted<TEffect, TValue> = {
  ok: true;
  value: TValue;
  effects: TEffect[];
};

export type Refused<TEffect, TError extends string> = {
  ok: false;
  error: TError;
  effects: TEffect[];
};

export const accept = <TEffect, TValue>(
  value: TValue,
  effects: TEffect[],
): Accepted<TEffect, TValue> => ({ ok: true, value, effects });

export const refuse = <TEffect, TError extends string>(
  error: TError,
  effects: TEffect[] = [],
): Refused<TEffect, TError> => ({ ok: false, error, effects });
