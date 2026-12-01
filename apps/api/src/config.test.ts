import { describe, expect, it } from 'vitest';
import { loadConfig, loadMigrateConfig } from './config';

describe('loadMigrateConfig', () => {
  it('needs only DATABASE_URL, so the deploy job never holds the admin key', () => {
    expect(loadMigrateConfig({ DATABASE_URL: 'postgres://x' })).toEqual({
      DATABASE_URL: 'postgres://x',
    });
  });

  it('rejects a missing DATABASE_URL', () => {
    expect(() => loadMigrateConfig({})).toThrow(/DATABASE_URL/);
  });
});

describe('loadConfig', () => {
  it('still requires the admin key for the server', () => {
    expect(() => loadConfig({ DATABASE_URL: 'postgres://x' })).toThrow(/ADMIN_API_KEY/);
  });
});
