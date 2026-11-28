/** The token of an `Authorization: Bearer <token>` header, or `undefined`. */
export function bearerToken(
  authorization: string | undefined,
): string | undefined {
  const match = authorization?.match(/^Bearer +(\S+)\s*$/i);
  return match?.[1];
}
