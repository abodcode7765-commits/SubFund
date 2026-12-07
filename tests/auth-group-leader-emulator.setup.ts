import { test as setup, expect } from '@playwright/test';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const AUTH_FILE = resolve(__dirname, '..', 'tests', '.auth', 'group-leader-emulator.json');

const TEST_GROUP_LEADER = { username: 'abod', password: '774067568' };

setup('authenticate as group leader (emulator)', async ({ page }) => {
  await page.goto('http://localhost:5173/login');
  await page.waitForLoadState('domcontentloaded');
  await page.waitForTimeout(2000);

  // Check if already on dashboard (already logged in)
  if (page.url().includes('/dashboard') || await page.locator('text=لوحة التحكم').first().isVisible().catch(() => false)) {
    console.log('✅ Already on dashboard, saving auth state');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(1000);
    await page.context().storageState({ path: AUTH_FILE });
    console.log(`✅ Group Leader auth state saved to ${AUTH_FILE}`);
    return;
  }

  // Fill login form
  await page.waitForSelector('#login-username', { timeout: 15000 });
  await page.fill('#login-username', TEST_GROUP_LEADER.username);
  await page.fill('#login-password', TEST_GROUP_LEADER.password);

  // Wait for OfflineBanner to disappear
  await page.waitForSelector('text=انقطع الاتصال', { state: 'hidden', timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(1000);

  // Click submit and wait for navigation to dashboard
  await Promise.all([
    page.waitForURL('**/dashboard', { timeout: 60000 }),
    page.click('button[type="submit"]')
  ]);

  await page.waitForLoadState('domcontentloaded');
  await page.waitForSelector('text=لوحة التحكم', { timeout: 30000 });
  await page.waitForTimeout(2000);

  // Save storage state
  await page.context().storageState({ path: AUTH_FILE });
  console.log(`✅ Group Leader auth state saved to ${AUTH_FILE}`);
});