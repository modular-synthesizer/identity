import { z } from 'zod';

const emptyAsUnset = (value: unknown) => (value === '' ? undefined : value);

/** JSON text, parsed. */
const json = z.string().transform((text, context) => {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    context.addIssue({ code: 'custom', message: 'not JSON' });
    return z.NEVER;
  }
});

/** The fields of an Ed25519 key in JWK form (RFC 8037), with its `kid`. */
const ed25519Fields = {
  kty: z.literal('OKP'),
  crv: z.literal('Ed25519'),
  kid: z.string().min(1),
  x: z.string().min(1),
};

const privateJwk = z.preprocess(
  emptyAsUnset,
  json.pipe(z.object({ ...ed25519Fields, d: z.string().min(1) })).optional(),
);

const publicJwk = z.preprocess(
  emptyAsUnset,
  json
    .pipe(
      z
        .looseObject(ed25519Fields)
        .refine((key) => key.d === undefined, 'a public key has no "d"')
        .transform(({ kty, crv, kid, x }) => ({ kty, crv, kid, x })),
    )
    .optional(),
);

export type Ed25519Jwk = {
  kty: 'OKP';
  crv: 'Ed25519';
  kid: string;
  x: string;
  /** The private part: absent from a public key. */
  d?: string;
};

export type Ed25519PrivateJwk = Ed25519Jwk & { d: string };

const commaSeparatedList = z
  .string()
  .default('')
  .transform((value) =>
    value
      .split(',')
      .map((item) => item.trim())
      .filter((item) => item.length > 0),
  );

export const envSchema = z
  .object({
    PORT: z.coerce.number().int().positive().default(3000),
    /** Pooled connection used by the application at runtime. */
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    /** `smtp://user:pass@host:587` (STARTTLS) or `smtps://user:pass@host:465` (TLS). */
    SMTP_URL: z.url({ protocol: /^smtps?$/ }),
    /** Default sender, e.g. `Synple <no-reply@example.com>`. */
    MAIL_FROM: z.string().min(1),
    /** Origins allowed by CORS, comma-separated. */
    CORS_ORIGINS: commaSeparatedList,
    /**
     * Set by Vercel: `production`, `preview`, `development` (or a custom environment).
     * Unset outside Vercel. Decides whether the Swagger UI is served.
     */
    VERCEL_ENV: z.string().optional(),
    /** Shared secret for `/internal/*` routes (Vercel Cron). Unset: those routes refuse every call. */
    CRON_SECRET: z.preprocess(emptyAsUnset, z.string().min(32).optional()),
    /** Set by Vercel: host of the deployment, without the scheme. */
    VERCEL_URL: z.string().optional(),
    /**
     * Private key that signs the access tokens (JWT), as an Ed25519 JWK with its `kid`.
     * Required on Vercel; unset locally and in tests, a key is generated at startup.
     */
    JWT_SIGNING_KEY: privateJwk,
    /** Public key of the previous signing key, still published in the JWKS during a rotation. */
    JWT_PREVIOUS_PUBLIC_KEY: publicJwk,
    /**
     * `iss` of the access tokens: the public URL of this environment, where services fetch
     * `/.well-known/jwks.json`. Required in production; elsewhere defaults to the Vercel
     * deployment URL, or to `http://localhost:<PORT>`.
     */
    JWT_ISSUER: z.preprocess(emptyAsUnset, z.url().optional()),
    /** `aud` of the access tokens: one audience for every Synple service. */
    JWT_AUDIENCE: z.preprocess(emptyAsUnset, z.string().default('synple')),
  })
  .superRefine((env, context) => {
    if (env.VERCEL_ENV !== undefined && env.JWT_SIGNING_KEY === undefined) {
      // A generated key would differ on every function instance.
      context.addIssue({
        code: 'custom',
        path: ['JWT_SIGNING_KEY'],
        message: 'required on Vercel',
      });
    }
    if (env.VERCEL_ENV === 'production' && env.JWT_ISSUER === undefined) {
      context.addIssue({
        code: 'custom',
        path: ['JWT_ISSUER'],
        message: 'required in production',
      });
    }
  });

/** The `iss` of the access tokens, see `JWT_ISSUER`. */
export function jwtIssuer(
  env: Pick<Env, 'JWT_ISSUER' | 'VERCEL_URL' | 'PORT'>,
): string {
  if (env.JWT_ISSUER !== undefined) return env.JWT_ISSUER.replace(/\/$/, '');
  if (env.VERCEL_URL !== undefined) return `https://${env.VERCEL_URL}`;
  return `http://localhost:${env.PORT}`;
}

export type Env = z.infer<typeof envSchema>;

/** `validate` hook for `ConfigModule.forRoot()`: fails startup with every invalid variable listed. */
export function validateEnv(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    throw new Error(`Invalid environment:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
