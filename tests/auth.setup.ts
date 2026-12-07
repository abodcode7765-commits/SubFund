import { test as setup, expect } from '@playwright/test';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const AUTH_FILE = resolve(__dirname, '..', 'tests', '.auth', 'fund-manager.json');

const TEST_ADMIN = { username: 'mohsen', password: '774067568' };

setup('authenticate as fund manager', async ({ page }) => {
  await page.goto('http://localhost:5173/login');
  
  // Wait for login form
  await page.waitForSelector('#login-username', { timeout: 15000 });
  
  // Fill credentials - use username (app queries system_users by username)
  await page.fill('#login-username', TEST_ADMIN.username);
  await page.fill('#login-password', TEST_ADMIN.password);
  
  // Wait for OfflineBanner to disappear
  await page.waitForSelector('text=انقطع الاتصال', { state: 'hidden', timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(1000);
  
  // Click submit and wait for navigation to dashboard (commit = navigation committed)
  await Promise.all([
    page.waitForURL('**/dashboard', { timeout: 60000, waitUntil: 'commit' }),
    page.click('button[type="submit"]')
  ]);
  
  await page.waitForLoadState('domcontentloaded');
  await page.waitForSelector('text=لوحة التحكم', { timeout: 30000 });
  await page.waitForTimeout(3000);
  
  // Save storage state
  await page.context().storageState({ path: AUTH_FILE });
  console.log(`✅ Auth state saved to ${AUTH_FILE}`);
});