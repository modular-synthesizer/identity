import { z } from 'zod';

const commaSeparatedList = z
  .string()
  .default('')
  .transform((value) =>
    value
      .split(',')
      .map((item) => item.trim())
      .filter((item) => item.length > 0),
  );

export const envSchema = z.object({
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
  CRON_SECRET: z.preprocess(
    (value) => (value === '' ? undefined : value),
    z.string().min(32).optional(),
  ),
});

export type Env = z.infer<typeof envSchema>;

/** `validate` hook for `ConfigModule.forRoot()`: fails startup with every invalid variable listed. */
export function validateEnv(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    throw new Error(`Invalid environment:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
