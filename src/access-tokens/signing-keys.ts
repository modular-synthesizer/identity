import { randomUUID } from 'node:crypto';
import {
  type CryptoKey,
  exportJWK,
  generateKeyPair,
  importJWK,
  type JWK,
} from 'jose';
import type { Ed25519Jwk, Ed25519PrivateJwk } from '../config/env.js';

/** `EdDSA` (RFC 8037) rather than the newer `Ed25519` identifier: every JWT library knows it. */
export const ACCESS_TOKEN_ALG = 'EdDSA';

export type SigningKeys = {
  /** Signs new tokens. */
  privateKey: CryptoKey;
  kid: string;
  /** What `/.well-known/jwks.json` publishes: the current public key, then the previous one. */
  publicJwks: JWK[];
};

const publicPart = ({ kty, crv, x, kid }: Ed25519Jwk): JWK => ({
  kty,
  crv,
  x,
  kid,
  alg: ACCESS_TOKEN_ALG,
  use: 'sig',
});

/**
 * The configured keys, or, when no key is configured (locally and in tests: on Vercel the
 * configuration refuses it), a key generated for the lifetime of the process.
 */
export async function loadSigningKeys(
  current: Ed25519PrivateJwk | undefined,
  previous: Ed25519Jwk | undefined,
): Promise<SigningKeys> {
  const signing = current ?? (await generateSigningJwk());
  const privateKey = (await importJWK(
    { ...signing },
    ACCESS_TOKEN_ALG,
  )) as CryptoKey;
  return {
    privateKey,
    kid: signing.kid,
    publicJwks: [
      publicPart(signing),
      ...(previous === undefined ? [] : [publicPart(previous)]),
    ],
  };
}

/** A new Ed25519 private key, as a JWK with a `kid`: what `JWT_SIGNING_KEY` holds. */
export async function generateSigningJwk(): Promise<Ed25519PrivateJwk> {
  const { privateKey } = await generateKeyPair(ACCESS_TOKEN_ALG, {
    crv: 'Ed25519',
    extractable: true,
  });
  const { x, d } = await exportJWK(privateKey);
  if (x === undefined || d === undefined) {
    throw new Error('the generated key is not an Ed25519 private key');
  }
  return { kty: 'OKP', crv: 'Ed25519', kid: randomUUID(), x, d };
}
