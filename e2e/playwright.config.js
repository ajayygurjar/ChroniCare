import { defineConfig, devices } from '@playwright/test';
import { API_PORT, DATABASE_URL, MAIL_PORT, WEB_URL } from './support/env.js';

// Starts its own API and web app on their own ports (so a running dev setup is left alone), points them
// at the test database, and drives them with Chromium. The tests share one seeded database, so they run
// one at a time.
export default defineConfig({
  testDir: './tests',
  globalSetup: './global-setup.js',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: WEB_URL,
    // The seed data is written for an Indian clinic, so show times the way its users would see them.
    locale: 'en-US',
    timezoneId: 'Asia/Kolkata',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      name: 'api',
      command: 'npx tsx src/server.ts',
      cwd: '../services/core-api',
      url: `http://localhost:${API_PORT}/health`,
      env: {
        NODE_ENV: 'development',
        PORT: String(API_PORT),
        DATABASE_URL,
        LOG_LEVEL: 'warn',
        APP_URL: WEB_URL,
        // Password reset emails go to the fake mail server in support/mailbox.js.
        SMTP_URL: `smtp://127.0.0.1:${MAIL_PORT}`,
        // Every test logs in, more often than a real person would in 15 minutes.
        AUTH_RATE_LIMIT_MAX: '1000',
      },
      timeout: 60_000,
    },
    {
      name: 'web',
      command: `npx vite --port ${new URL(WEB_URL).port} --strictPort`,
      cwd: '../apps/web',
      url: WEB_URL,
      env: { API_PROXY_TARGET: `http://localhost:${API_PORT}` },
      timeout: 60_000,
    },
  ],
});
