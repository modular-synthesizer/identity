import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  createLocalJWKSet,
  type JSONWebKeySet,
  jwtVerify,
  SignJWT,
} from 'jose';
import { z } from 'zod';
import { Clock } from '../clock/clock.js';
import { type Env, jwtIssuer } from '../config/env.js';
import type { AccessClaims } from '../features/sessions/core/shared/accessToken.js';
import {
  ACCESS_TOKEN_ALG,
  loadSigningKeys,
  type SigningKeys,
} from './signing-keys.js';

/** `typ` of the access tokens (RFC 9068): a JWT of another kind can't pass for one. */
export const ACCESS_TOKEN_TYP = 'at+jwt';

/** What a valid access token says about its bearer. */
export type AccessTokenSubject = {
  accountId: string;
  sessionId: string;
  permissions: string[];
};

/** The claims this service puts in a token, checked once the signature is. */
const verifiedClaims = z.object({
  sub: z.string().min(1),
  sid: z.string().min(1),
  permissions: z.array(z.string()),
});

/**
 * Signs the access tokens and verifies them, with the Ed25519 key of this environment.
 * Any service can verify them too, with the public keys published by `jwks()`.
 */
@Injectable()
export class AccessTokens implements OnModuleInit {
  private keys: SigningKeys;
  private verificationKeys: ReturnType<typeof createLocalJWKSet>;
  private readonly issuer: string;
  private readonly audience: string;

  constructor(
    @Inject(ConfigService) private readonly config: ConfigService<Env, true>,
    @Inject(Clock) private readonly clock: Clock,
  ) {
    this.issuer = jwtIssuer({
      PORT: config.get('PORT', { infer: true }),
      VERCEL_URL: config.get('VERCEL_URL', { infer: true }),
      JWT_ISSUER: config.get('JWT_ISSUER', { infer: true }),
    });
    this.audience = config.get('JWT_AUDIENCE', { infer: true });
  }

  async onModuleInit(): Promise<void> {
    this.keys = await loadSigningKeys(
      this.config.get('JWT_SIGNING_KEY', { infer: true }),
      this.config.get('JWT_PREVIOUS_PUBLIC_KEY', { infer: true }),
    );
    this.verificationKeys = createLocalJWKSet(this.jwks());
  }

  sign({
    sub,
    username,
    sid,
    jti,
    permissions,
    iat,
    exp,
  }: AccessClaims): Promise<string> {
    return new SignJWT({ username, sid, permissions })
      .setProtectedHeader({
        alg: ACCESS_TOKEN_ALG,
        typ: ACCESS_TOKEN_TYP,
        kid: this.keys.kid,
      })
      .setIssuer(this.issuer)
      .setAudience(this.audience)
      .setSubject(sub)
      .setJti(jti)
      .setIssuedAt(iat)
      .setExpirationTime(exp)
      .sign(this.keys.privateKey);
  }

  /**
   * The subject of a valid access token, or `undefined` for anything else: a malformed,
   * forged, expired token, one of another issuer or audience, or a refresh token.
   */
  async verify(token: string): Promise<AccessTokenSubject | undefined> {
    try {
      const { payload } = await jwtVerify(token, this.verificationKeys, {
        algorithms: [ACCESS_TOKEN_ALG],
        typ: ACCESS_TOKEN_TYP,
        issuer: this.issuer,
        audience: this.audience,
        requiredClaims: ['sub', 'sid', 'jti', 'iat', 'exp', 'permissions'],
        currentDate: this.clock.now(),
      });
      const claims = verifiedClaims.safeParse(payload);
      if (!claims.success) return undefined;
      return {
        accountId: claims.data.sub,
        sessionId: claims.data.sid,
        permissions: claims.data.permissions,
      };
    } catch {
      return undefined;
    }
  }

  /** The public keys, for `/.well-known/jwks.json`. */
  jwks(): JSONWebKeySet {
    return { keys: this.keys.publicJwks };
  }
}
