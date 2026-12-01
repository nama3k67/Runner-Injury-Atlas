import { z } from 'zod';

export const CONFIG = Symbol('CONFIG');

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3001),
  DATABASE_URL: z.string().min(1),
  /** Shared secret for reviewer/admin endpoints. Replace with real auth before going public (ADR 0005). */
  ADMIN_API_KEY: z.string().min(24),
  CORS_ORIGIN: z.string().default('http://localhost:3000'),
  /**
   * Reverse proxies in front of the API (Render's is 1, ADR 0015). Express then takes the
   * reader's address from X-Forwarded-For, so rate limits apply per reader. 0 trusts no
   * header: a wrong, too-high value would let clients forge their address.
   */
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(0),
});

export type AppConfig = z.infer<typeof envSchema>;

function parseEnv<T extends z.ZodType>(schema: T, env: NodeJS.ProcessEnv): z.infer<T> {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`);
    throw new Error(`Invalid environment:\n${lines.join('\n')}\nSee apps/api/.env.example`);
  }
  return parsed.data;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  return parseEnv(envSchema, env);
}

/** Migrations need the database only; the deploy job does not get the admin key (docs/deploy.md). */
export function loadMigrateConfig(env: NodeJS.ProcessEnv = process.env) {
  return parseEnv(envSchema.pick({ DATABASE_URL: true }), env);
}
