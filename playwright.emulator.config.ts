import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 1,
  workers: 1,
  reporter: [
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ['list'],
  ],
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    navigationTimeout: 60000,
    actionTimeout: 60000,
  },
  projects: [
    {
      name: 'setup-fund-manager',
      testMatch: /auth-emulator\.setup\.ts/,
    },
    {
      name: 'setup-group-leader',
      testMatch: /auth-group-leader-emulator\.setup\.ts/,
    },
    {
      name: 'Desktop Chrome (Fund Manager)',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, storageState: 'tests/.auth/fund-manager-emulator.json' },
      dependencies: ['setup-fund-manager'],
    },
    {
      name: 'Desktop Chrome (Group Leader)',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, storageState: 'tests/.auth/group-leader-emulator.json' },
      dependencies: ['setup-group-leader'],
    },
    {
      name: 'iPhone 14 (Fund Manager)',
      use: {
        ...devices['iPhone 14'],
        viewport: { width: 390, height: 844 },
        userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
        storageState: 'tests/.auth/fund-manager-emulator.json',
      },
      dependencies: ['setup-fund-manager'],
    },
    {
      name: 'Pixel 7 (Fund Manager)',
      use: {
        ...devices['Pixel 7'],
        viewport: { width: 393, height: 851 },
        storageState: 'tests/.auth/fund-manager-emulator.json',
      },
      dependencies: ['setup-fund-manager'],
    },
  ],
  webServer: {
    command: 'npx vite preview --port 5173 --host',
    url: 'http://localhost:5173',
    reuseExistingServer: true,
    timeout: 120000,
  },
  timeout: 120000,
  expect: {
    toHaveScreenshot: {
      maxDiffPixels: 100,
      threshold: 0.2,
    },
  },
});