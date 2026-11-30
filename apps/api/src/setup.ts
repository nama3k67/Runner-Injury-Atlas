import type { NestExpressApplication } from '@nestjs/platform-express';
import type { AppConfig } from './config';

/** Everything main.ts does to the app before listening, shared with the tests. */
export function setupApp(app: NestExpressApplication, config: AppConfig): void {
  app.set('trust proxy', config.TRUST_PROXY_HOPS);
  app.setGlobalPrefix('api');
  app.enableCors({ origin: corsOrigins(config.CORS_ORIGIN) });
  app.enableShutdownHooks();
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * CORS_ORIGIN is a comma-separated list. `https://*.example.dev` allows exactly one subdomain
 * label in its place, for Pages preview deploys (ADR 0015); everything else must match exactly.
 */
export const corsOrigins = (list: string): (string | RegExp)[] =>
  list
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean)
    .map((o) => {
      const [scheme, host] = o.split('://*.');
      return host === undefined
        ? o
        : new RegExp(`^${escapeRe(scheme ?? '')}://[a-z0-9-]+\\.${escapeRe(host)}$`);
    });
