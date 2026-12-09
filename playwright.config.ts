import { defineConfig, devices } from '@playwright/test';

const AUTH_SPEC = /auth\.spec\.ts/;

export default defineConfig({
  testDir: 'tests/e2e',
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: 'http://localhost:3000' },
  projects: [
    {
      name: 'desktop',
      testIgnore: AUTH_SPEC,
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'mobile',
      testIgnore: AUTH_SPEC,
      use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } },
    },
    // The mock holds one signed-in reader, so the auth spec runs once, serially, and covers both
    // widths itself.
    { name: 'auth', testMatch: AUTH_SPEC, use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: [
    {
      command: 'node tests/e2e/mock-qf/server.ts',
      url: 'http://localhost:4010/.well-known/jwks.json',
      reuseExistingServer: !process.env.CI,
    },
    {
      command: 'pnpm dev',
      url: 'http://localhost:3000',
      reuseExistingServer: !process.env.CI,
      env: { QF_AUTH_ORIGIN: 'http://localhost:4010', QF_USER_API_ORIGIN: 'http://localhost:4010' },
    },
  ],
});
