import 'reflect-metadata';
import { openApiDocument } from '@atlas/contracts/openapi';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module';
import { type AppConfig, CONFIG } from '../src/config';
import { setupApp } from '../src/setup';

let app: NestExpressApplication;

beforeAll(async () => {
  const config: AppConfig = {
    PORT: 0,
    DATABASE_URL: 'pglite://memory',
    ADMIN_API_KEY: 'test-admin-key-test-admin-key',
    CORS_ORIGIN: 'http://localhost:3000',
    TRUST_PROXY_HOPS: 1,
  };
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(CONFIG)
    .useValue(config)
    .compile();
  app = moduleRef.createNestApplication<NestExpressApplication>();
  setupApp(app, config);
  await app.init();
});

afterAll(async () => {
  await app?.close();
});

const documented = Object.entries(openApiDocument().paths).flatMap(([path, methods]) =>
  Object.entries(methods).map(([method, operation]) => ({
    path,
    method: method as 'get' | 'post' | 'patch',
    operation,
  })),
);

/** What Nest registered on Express, such as `patch /api/feedback/{id}/resolve`. */
function servedRoutes(): string[] {
  const { router } = app.getHttpAdapter().getInstance() as {
    router: { stack: { route?: { path: string; methods: Record<string, boolean> } }[] };
  };
  return router.stack.flatMap(({ route }) =>
    route
      ? Object.keys(route.methods).map((m) => `${m} ${route.path.replace(/:(\w+)/g, '{$1}')}`)
      : [],
  );
}

describe('the OpenAPI document describes this API (#26)', () => {
  it('has every route the API serves, and no other', () => {
    expect(documented.map((d) => `${d.method} ${d.path}`).sort()).toEqual(servedRoutes().sort());
  });

  it('marks exactly the routes that refuse a request without the admin key', async () => {
    const id = '00000000-0000-4000-8000-000000000000';
    for (const { path, method, operation } of documented) {
      const url = path.replace('{id}', id);
      const res = await request(app.getHttpServer())[method](url);
      expect(res.status === 401, `${method} ${path}`).toBe(operation.security !== undefined);
    }
  });
});
