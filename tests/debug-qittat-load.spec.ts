import { test, expect } from '@playwright/test';

test('should debug qittat page load', async ({ page }) => {
  const errors: string[] = [];
  const networkRequests: any[] = [];
  
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', err => errors.push(err.message));
  page.on('request', req => {
    if (req.url().includes('firestore') || req.url().includes('datastore')) {
      networkRequests.push({ url: req.url(), method: req.method() });
    }
  });
  page.on('response', resp => {
    if (resp.url().includes('firestore') || resp.url().includes('datastore')) {
      networkRequests.push({ url: resp.url(), status: resp.status() });
    }
  });

  await page.goto('/login');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1000);
  
  await page.locator('#login-username').fill('m.mohsen');
  await page.locator('#login-password').fill('password123');
  await page.locator('button[type="submit"]').click();
  
  await page.waitForURL('**/dashboard', { timeout: 120000 });
  await page.waitForLoadState('networkidle', { timeout: 120000 });
  await page.waitForTimeout(2000);
  
  console.log('=== On Dashboard ===');
  
  // Now navigate to qittat
  await page.goto('/qittat');
  console.log('=== Navigated to /qittat ===');
  
  // Wait with longer timeout
  try {
    await page.waitForLoadState('networkidle', { timeout: 60000 });
    console.log('=== Network idle reached ===');
  } catch (e) {
    console.log('=== Network idle TIMEOUT ===');
  }
  
  await page.waitForTimeout(5000);
  
  console.log('Errors:', errors);
  console.log('Network requests:', networkRequests.length);
  networkRequests.forEach(r => console.log('  ', r.method || '', r.url, r.status || ''));
  
  const finalUrl = page.url();
  console.log('Final URL:', finalUrl);
  
  await page.screenshot({ path: 'test-results/debug-qittat.png', fullPage: true });
});