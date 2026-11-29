import { test, expect } from '@playwright/test';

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
  await page.waitForTimeout(3000);
}

test('MobileBottomNav on multiple pages after login', async ({ page }) => {
  // Login once
  await login(page, 'm.mohsen', 'password123');
  
  // Check MobileBottomNav on dashboard
  const bottomNav = page.locator('[data-testid="mobile-bottom-nav"]');
  await expect(bottomNav).toBeVisible({ timeout: 10000 });
  console.log('MobileBottomNav visible on dashboard');
  
  // Navigate to members
  await page.goto('/members');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);
  
  const bottomNav2 = page.locator('[data-testid="mobile-bottom-nav"]');
  await expect(bottomNav2).toBeVisible({ timeout: 10000 });
  console.log('MobileBottomNav visible on members');
  
  // Navigate to groups
  await page.goto('/groups');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);
  
  const bottomNav3 = page.locator('[data-testid="mobile-bottom-nav"]');
  await expect(bottomNav3).toBeVisible({ timeout: 10000 });
  console.log('MobileBottomNav visible on groups');
  
  // Navigate to subscriptions
  await page.goto('/subscriptions');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);
  
  const bottomNav4 = page.locator('[data-testid="mobile-bottom-nav"]');
  await expect(bottomNav4).toBeVisible({ timeout: 10000 });
  console.log('MobileBottomNav visible on subscriptions');
  
  // Navigate to payments
  await page.goto('/payments');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);
  
  const bottomNav5 = page.locator('[data-testid="mobile-bottom-nav"]');
  await expect(bottomNav5).toBeVisible({ timeout: 10000 });
  console.log('MobileBottomNav visible on payments');
});