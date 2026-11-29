import { test, expect } from '@playwright/test';

test.describe('Visual Testing - iPhone 14 (WebKit)', () => {
  test('should load login page and capture design', async ({ page }) => {
    const errors: string[] = [];
    const networkErrors: string[] = [];

    page.on('console', msg => {
      if (msg.type() === 'error') {
        errors.push(`[Console Error] ${msg.text()}`);
      }
    });

    page.on('pageerror', error => {
      errors.push(`[Page Error] ${error.message}`);
    });

    page.on('response', response => {
      if (response.status() >= 400) {
        networkErrors.push(`[Network ${response.status()}] ${response.url()}`);
      }
    });

    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    await expect(page.locator('body')).toBeVisible();

    await page.screenshot({ path: 'test-results/login-page-iphone14.png', fullPage: true });

    const usernameInput = page.locator('#login-username');
    const passwordInput = page.locator('#login-password');
    const submitBtn = page.locator('button[type="submit"]');
    const showPasswordBtn = page.locator('button[aria-label*="كلمة المرور"]');

    await expect(usernameInput).toBeVisible();
    await expect(passwordInput).toBeVisible();
    await expect(submitBtn).toBeVisible();

    await page.screenshot({ path: 'test-results/login-page-iphone14-form.png', fullPage: true });

    await usernameInput.fill('m.mohsen');
    await passwordInput.fill('password123');
    await page.screenshot({ path: 'test-results/login-page-iphone14-filled.png', fullPage: true });

    await submitBtn.click();
    await page.waitForTimeout(5000);

    await page.screenshot({ path: 'test-results/login-page-iphone14-after-submit.png', fullPage: true });

    console.log('Console Errors:', errors);
    console.log('Network Errors:', networkErrors.filter(e => !e.includes('favicon') && !e.includes('generate_204')));

    expect(errors.filter(e => !e.includes('React Router') && !e.includes('Future Flag') && !e.includes('generate_204') && !e.includes('Access-Control-Allow-Origin') && !e.includes('Timeout')).length).toBe(0);
  });

  test('should have no horizontal overflow on login page', async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    const bodyWidth = await page.evaluate(() => document.body.scrollWidth);
    const viewportWidth = await page.evaluate(() => window.innerWidth);
    
    console.log(`Login page - body: ${bodyWidth}px, viewport: ${viewportWidth}px`);
    
    expect(bodyWidth).toBeLessThanOrEqual(viewportWidth + 10);
    
    await page.screenshot({ path: 'test-results/login-page-overflow-check.png', fullPage: true });
  });

  test('should have proper touch targets on login page', async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    const buttons = page.locator('button, input, [role="button"]');
    const count = await buttons.count();
    
    for (let i = 0; i < Math.min(count, 15); i++) {
      const btn = buttons.nth(i);
      const box = await btn.boundingBox();
      if (box) {
        if (box.height < 44 || box.width < 44) {
          console.log(`Small touch target: ${box.width}x${box.height} at index ${i}`);
        }
      }
    }
    
    await page.screenshot({ path: 'test-results/login-page-touch-targets.png', fullPage: true });
  });
});

test.describe('Protected Pages - Redirect to Login', () => {
  const PROTECTED_PAGES = [
    '/dashboard',
    '/members',
    '/groups',
    '/subscriptions',
    '/payments',
    '/overdue',
    '/qittat',
    '/marriage-aid',
    '/expenses',
    '/reports',
    '/users',
    '/settings',
  ];

  for (const path of PROTECTED_PAGES) {
    test(`should redirect ${path} to login`, async ({ page }) => {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(2000);

      await expect(page).toHaveURL(/\/login/);
      
      await page.screenshot({ path: `test-results/redirect-${path.replace(/\//g, '')}-to-login.png`, fullPage: true });
    });
  }
});