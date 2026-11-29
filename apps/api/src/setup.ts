import type { NestExpressApplication } from '@nestjs/platform-express';
import type { AppConfig } from './config';

/** Everything main.ts does to the app before listening, shared with the tests. */
export function setupApp(app: NestExpressApplication, config: AppConfig): void {
  app.set('trust proxy', config.TRUST_PROXY_HOPS);
  app.setGlobalPrefix('api');
  app.enableCors({ origin: config.CORS_ORIGIN.split(',').map((o) => o.trim()) });
  app.enableShutdownHooks();
}
