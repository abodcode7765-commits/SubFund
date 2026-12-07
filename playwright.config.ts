import { defineConfig, devices } from '@playwright/test';
import path from 'path';

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ['list'],
  ],
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    navigationTimeout: 120000,
    actionTimeout: 120000,
  },
  projects: [
    {
      name: 'setup-fund-manager',
      testMatch: /auth\.setup\.ts/,
    },
    {
      name: 'setup-group-leader',
      testMatch: /auth-group-leader\.setup\.ts/,
    },
    {
      name: 'Desktop Chrome (Fund Manager)',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'Desktop Chrome (Group Leader)',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, storageState: 'tests/.auth/group-leader.json' },
      dependencies: ['setup-group-leader'],
    },
    {
      name: 'iPhone 14 (Fund Manager)',
      use: {
        ...devices['iPhone 14'],
        viewport: { width: 390, height: 844 },
        userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
        storageState: 'tests/.auth/fund-manager.json',
      },
      dependencies: ['setup-fund-manager'],
    },
    {
      name: 'Pixel 7 (Fund Manager)',
      use: {
        ...devices['Pixel 7'],
        viewport: { width: 393, height: 851 },
        storageState: 'tests/.auth/fund-manager.json',
      },
      dependencies: ['setup-fund-manager'],
    },
    {
      name: 'Desktop Chrome (No Auth)',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:5173',
    reuseExistingServer: !process.env.CI,
    timeout: 300000,
  },
  timeout: 300000,
  expect: {
    toHaveScreenshot: {
      maxDiffPixels: 100,
      threshold: 0.2,
    },
  },
});