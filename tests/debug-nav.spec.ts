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

test('Debug navigation to members', async ({ page }) => {
  // Login once
  await login(page, 'm.mohsen', 'password123');
  
  // Check MobileBottomNav on dashboard
  const bottomNav = page.locator('[data-testid="mobile-bottom-nav"]');
  await expect(bottomNav).toBeVisible({ timeout: 10000 });
  console.log('MobileBottomNav visible on dashboard');
  console.log('URL after login:', page.url());
  
  // Navigate to members
  await page.goto('/members');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);
  
  console.log('URL after goto members:', page.url());
  
  // Check if we're still on dashboard or redirected
  const currentUrl = page.url();
  console.log('Current URL:', currentUrl);
  
  // Check page content
  const bodyText = await page.locator('body').textContent();
  console.log('Body text length:', bodyText?.length);
  console.log('Body contains login:', bodyText?.includes('تسجيل الدخول') || bodyText?.includes('Login'));
  
  // Check if MobileBottomNav exists in DOM
  const bottomNavCount = await page.locator('[data-testid="mobile-bottom-nav"]').count();
  console.log('MobileBottomNav count:', bottomNavCount);
  
  if (bottomNavCount > 0) {
    const bottomNav2 = page.locator('[data-testid="mobile-bottom-nav"]');
    const isVisible = await bottomNav2.isVisible();
    console.log('MobileBottomNav isVisible:', isVisible);
  }
  
  // Check all nav elements
  const allNavs = await page.locator('nav').all();
  console.log('Total nav elements:', allNavs.length);
  for (let i = 0; i < allNavs.length; i++) {
    const nav = allNavs[i];
    const testId = await nav.getAttribute('data-testid');
    const className = await nav.getAttribute('class');
    const display = await nav.evaluate(el => getComputedStyle(el).display);
    console.log(`Nav ${i}: testId=${testId}, class=${className}, display=${display}`);
  }
});