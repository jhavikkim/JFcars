import { defineConfig, devices } from '@playwright/test';

const origin = 'http://127.0.0.1:3274';

export default defineConfig({
  testDir: './tests/browser',
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: { baseURL: origin, trace: 'retain-on-failure' },
  projects: [{ name: 'Chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run build && node --import tsx tests/browser/server.ts',
    url: `${origin}/api/health`,
    timeout: 90_000,
    reuseExistingServer: false,
    env: { JFCARS_TEST_ORIGIN: origin },
  },
});
