import { test, expect } from '@playwright/test';

test('should debug login step by step', async ({ page }) => {
  const errors: string[] = [];
  const networkErrors: string[] = [];
  
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
    if (msg.type() === 'log') console.log('[Browser Console]', msg.text());
  });
  page.on('pageerror', err => errors.push(err.message));
  page.on('response', resp => {
    if (resp.status() >= 400) networkErrors.push(`${resp.status()} ${resp.url()}`);
  });

  await page.goto('/login');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1000);
  
  console.log('=== STEP 1: Page loaded ===');
  
  // Fill form
  await page.locator('#login-username').fill('m.mohsen');
  await page.locator('#login-password').fill('password123');
  console.log('=== STEP 2: Form filled ===');
  
  // Click submit and wait for navigation
  await page.locator('button[type="submit"]').click();
  console.log('=== STEP 3: Submit clicked ===');
  
  // Wait for either navigation or error
  await page.waitForTimeout(8000);
  
  const finalUrl = page.url();
  console.log('=== FINAL URL:', finalUrl);
  console.log('=== Console errors:', errors.filter(e => !e.includes('Future Flag')));
  console.log('=== Network errors:', networkErrors.filter(e => !e.includes('generate_204')));
  
  // Check for error messages
  const errorElements = await page.locator('[class*="error"], [class*="alert"], [class*="Error"], [class*="Alert"], [role="alert"]').all();
  for (const el of errorElements) {
    const text = await el.textContent();
    if (text && text.trim()) console.log('=== Error element:', text.trim());
  }
  
  // Check loading state
  const loadingCount = await page.locator('text=/جاري|تحميل|loading/i').count();
  console.log('=== Loading indicators:', loadingCount);
  
  // Check if form still visible
  const formVisible = await page.locator('#login-username').isVisible();
  console.log('=== Form still visible:', formVisible);
  
  await page.screenshot({ path: 'test-results/debug-login-step.png', fullPage: true });
});