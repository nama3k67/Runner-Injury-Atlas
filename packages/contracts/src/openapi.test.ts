import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { openApiDocument } from './openapi';

const document = openApiDocument();

describe('OpenAPI document (#26)', () => {
  it('openapi.json is up to date: run `pnpm openapi` after changing a contract', () => {
    const committed = JSON.parse(readFileSync(new URL('../openapi.json', import.meta.url), 'utf8'));
    expect(committed).toEqual(document);
  });

  it('every $ref points at a schema in the document', () => {
    const refs = [...JSON.stringify(document).matchAll(/"\$ref":"([^"]+)"/g)].map(([, ref]) => ref);
    const known = Object.keys(document.components.schemas).map((n) => `#/components/schemas/${n}`);
    expect(refs.length).toBeGreaterThan(0);
    expect(known).toEqual(expect.arrayContaining(refs));
  });

  it('describes a request as it is sent and says which query parameters are required', () => {
    expect(document.components.schemas.CreateFeedback).toMatchObject({
      required: ['injurySlug', 'kind', 'message'],
    });
    const badge = document.paths['/api/reviews/badge']?.get?.parameters;
    expect(badge?.map((p) => [p.name, p.in, p.required])).toEqual([
      ['injurySlug', 'query', true],
      ['contentHash', 'query', true],
    ]);
    const list = document.paths['/api/feedback']?.get?.parameters;
    expect(list?.map((p) => [p.name, p.required])).toEqual([
      ['injurySlug', false],
      ['status', false],
    ]);
  });
});
