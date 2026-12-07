import { test } from '@playwright/test';

test('debug login', async ({ page }) => {
  await page.goto('http://localhost:5173/login');
  await page.waitForLoadState('domcontentloaded');
  await page.waitForTimeout(3000);
  
  console.log('Page URL:', page.url());
  console.log('Page title:', await page.title());
  
  // Check for any console errors
  page.on('console', msg => console.log('CONSOLE:', msg.type(), msg.text()));
  page.on('pageerror', err => console.log('PAGE ERROR:', err.message));
  
  // Fill login form with username (not email)
  await page.fill('#login-username', 'mohsen');
  await page.fill('#login-password', '774067568');
  await page.waitForTimeout(1000);
  
  // Click submit
  await page.click('button[type="submit"]');
  
  // Wait and see what happens
  await page.waitForTimeout(10000);
  
  console.log('URL after 10s:', page.url());
  
  // Check for error messages
  const alerts = await page.locator('[role="alert"], .error, [class*="error"]').all();
  for (const alert of alerts) {
    const text = await alert.textContent();
    console.log('Alert:', text);
  }
  
  await page.screenshot({ path: 'test-results/debug-login.png', fullPage: true });
});