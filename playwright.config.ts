import { defineConfig, devices } from '@playwright/test';

// Browser smoke tests against `next dev` + the local Supabase stack (`supabase start` first).
// Another project on port 3000? Run with E2E_PORT=3100.
const PORT = process.env.E2E_PORT ?? '3000';

export default defineConfig({
  testDir: 'e2e',
  timeout: 90_000,
  fullyParallel: false,
  workers: 1,
  use: { baseURL: `http://localhost:${PORT}`, trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Pixel 7'] } }, // Dad reviews on a phone
  ],
  webServer: { command: `pnpm dev --port ${PORT}`, url: `http://localhost:${PORT}/login`, reuseExistingServer: true, timeout: 120_000 },
});
