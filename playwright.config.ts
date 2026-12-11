import { defineConfig, devices } from '@playwright/test';

/**
 * Web smoke tests. They run against the static web export in dist/,
 * so run `npm run export:web` first (the `e2e` script does both).
 */
export default defineConfig({
  testDir: './e2e',
  workers: 2,
  retries: 0,
  use: {
    baseURL: 'http://127.0.0.1:8099',
    // UK English: a 24 hour clock and weeks that start on Monday.
    locale: 'en-GB',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'phone', use: { ...devices['Pixel 7'] } },
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: {
    command: 'python3 -m http.server 8099 --bind 127.0.0.1 --directory dist',
    url: 'http://127.0.0.1:8099',
    reuseExistingServer: true,
    timeout: 30_000,
  },
});
