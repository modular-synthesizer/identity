// Prints a new Ed25519 signing key for the access tokens: the JWK to put in
// JWT_SIGNING_KEY, and its public part, for JWT_PREVIOUS_PUBLIC_KEY at the next rotation.
// Usage: pnpm jwt:generate-key
import { generateKeyPairSync, randomUUID } from 'node:crypto';

const { privateKey } = generateKeyPairSync('ed25519');
const { kty, crv, x, d } = privateKey.export({ format: 'jwk' });
const kid = randomUUID();

console.log(`JWT_SIGNING_KEY='${JSON.stringify({ kty, crv, kid, x, d })}'`);
console.log(
  `# Public part, for JWT_PREVIOUS_PUBLIC_KEY once this key is replaced:\n` +
    `# '${JSON.stringify({ kty, crv, kid, x })}'`,
);
