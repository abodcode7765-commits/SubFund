import { test as setup, expect } from '@playwright/test';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const AUTH_FILE = resolve(__dirname, '..', 'tests', '.auth', 'group-leader.json');

const TEST_GROUP_LEADER = { username: 'abod', password: '774067568' };

setup('authenticate as group leader', async ({ page }) => {
  await page.goto('http://localhost:5173/login');
  
  // Wait for login form
  await page.waitForSelector('#login-username', { timeout: 15000 });
  
  // Fill credentials
  await page.fill('#login-username', TEST_GROUP_LEADER.username);
  await page.fill('#login-password', TEST_GROUP_LEADER.password);
  
  // Wait for OfflineBanner to disappear
  await page.waitForSelector('text=انقطع الاتصال', { state: 'hidden', timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(1000);
  
  // Click submit and wait for navigation to dashboard
  await Promise.all([
    page.waitForURL('**/dashboard', { timeout: 90000 }),
    page.click('button[type="submit"]')
  ]);
  
  await page.waitForLoadState('domcontentloaded');
  await page.waitForSelector('text=لوحة التحكم', { timeout: 30000 });
  
  // Wait for Firebase auth to fully initialize
  await page.waitForTimeout(5000);
  
  // Save storage state
  await page.context().storageState({ path: AUTH_FILE });
  console.log(`✅ Group Leader auth state saved to ${AUTH_FILE}`);
});