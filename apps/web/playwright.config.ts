import { defineConfig, devices } from '@playwright/test';

const ADMIN_API_KEY = 'e2e-admin-key-e2e-admin-key-e2e';
// Set both to run next to a dev server or another worktree's tests (#238).
const WEB_PORT = process.env.WEB_PORT || '3000';
const API_PORT = process.env.API_PORT || '3001';
const WEB_URL = `http://localhost:${WEB_PORT}`;

// Boots the real stack: the built API on in-process Postgres (PGlite) and the
// prerendered web app. No Docker, no shared state between runs.
export default defineConfig({
  testDir: './e2e',
  // Lets --shard split by test, not by file. Tests still run one at a time (workers: 1).
  fullyParallel: true,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: WEB_URL,
    trace: 'retain-on-failure',
    // Set CHROME_PATH to reuse an installed Chrome instead of downloading one.
    launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {},
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  metadata: { adminKey: ADMIN_API_KEY },
  webServer: [
    {
      command: 'pnpm --filter @atlas/api build && pnpm --filter @atlas/api start',
      url: `http://localhost:${API_PORT}/api/health`,
      env: {
        PORT: API_PORT,
        CORS_ORIGIN: WEB_URL,
        DATABASE_URL: 'pglite://memory',
        ADMIN_API_KEY,
      },
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      // strictPort: fail on a busy port instead of moving to the next one.
      command: `pnpm build && pnpm exec vite preview --port ${WEB_PORT} --strictPort`,
      url: WEB_URL,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
