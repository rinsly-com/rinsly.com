import { defineConfig, devices } from '@playwright/test'

import 'dotenv/config'
import { readServerEnv } from './src/lib/env'

export default defineConfig({
  testDir: './tests/e2e',
  forbidOnly: !!readServerEnv().CI,
  retries: readServerEnv().CI ? 2 : 0,
  // One worker. These tests share one dev server, one D1 and one admin.
  // Payload locks a document per session and stores the edit-view preference
  // per user, so a second worker steals the lock or flips the preference.
  workers: 1,
  reporter: 'html',
  use: {
    baseURL: readServerEnv().PLAYWRIGHT_BASE_URL || 'http://localhost:3000',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], channel: 'chromium' },
    },
  ],
  webServer: {
    command: 'pnpm dev',
    // test:e2e loads tsx through NODE_OPTIONS for Playwright itself. pnpm 11 would
    // inherit that import and crash resolving the optional .pnpmfile.mjs. The dev
    // script sets its own NODE_OPTIONS for next, so nothing else is lost here.
    env: { NODE_OPTIONS: '--no-deprecation' },
    reuseExistingServer: true,
    url: 'http://localhost:3000',
  },
})
