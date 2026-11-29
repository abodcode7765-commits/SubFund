import { test as setup, expect } from '@playwright/test';

const TEST_USERS = {
  fundManager: { username: 'm.mohsen', password: 'password123', role: 'مدير الصندوق' },
};

async function login(page: any, username: string, password: string) {
  await page.goto('/login');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1000);
  await page.locator('#login-username').fill(username);
  await page.locator('#login-password').fill(password);
  await page.locator('button[type="submit"]').click();
  await page.waitForURL('**/dashboard', { timeout: 30000, waitUntil: 'commit' });
  await page.waitForTimeout(5000);
}

setup('authenticate as fund manager', async ({ page }) => {
  await page.goto('/login');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1000);
  await page.locator('#login-username').fill('m.mohsen');
  await page.locator('#login-password').fill('password123');
  await page.locator('button[type="submit"]').click();
  await page.waitForURL('**/dashboard', { timeout: 30000, waitUntil: 'commit' });
  await page.waitForTimeout(5000);
  
  // Save storage state including IndexedDB
  await page.context().storageState({ path: 'tests/.auth/fund-manager.json', indexedDB: true });
});