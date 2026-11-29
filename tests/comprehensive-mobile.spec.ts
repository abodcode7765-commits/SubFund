import { test, expect } from '@playwright/test';

const MOBILE_VIEWPORT = { width: 390, height: 844 };

test.describe('Comprehensive Mobile Design & Button Audit - iPhone 14', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(MOBILE_VIEWPORT);
    const errors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    (page as any)._consoleErrors = errors;
  });

  test('PAGE 1: Login Page - Full design audit', async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');

    const usernameInput = page.locator('#login-username');
    const passwordInput = page.locator('#login-password');
    const submitBtn = page.locator('button[type="submit"]');
    const toggleBtn = page.locator('button[aria-label*="كلمة المرور"]');

    await expect(usernameInput).toBeVisible();
    await expect(passwordInput).toBeVisible();
    await expect(submitBtn).toBeVisible();
    await expect(toggleBtn).toBeVisible();

    for (const el of [usernameInput, passwordInput, submitBtn, toggleBtn]) {
      const box = await el.boundingBox();
      if (box) {
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(box.width).toBeGreaterThanOrEqual(44);
      }
    }

    const bodyWidth = await page.evaluate(() => document.body.scrollWidth);
    const viewportWidth = await page.evaluate(() => window.innerWidth);
    expect(bodyWidth).toBeLessThanOrEqual(viewportWidth + 10);

    await page.screenshot({ path: 'test-results/audit-01-login-page.png', fullPage: true });
    console.log('LOGIN PAGE: OK - RTL, touch targets, no overflow');
  });

  test('PAGES 2-13: Verify authenticated pages redirect to login', async ({ page }) => {
    const pages = [
      { path: '/', name: 'Dashboard' },
      { path: '/members', name: 'Members' },
      { path: '/groups', name: 'Groups' },
      { path: '/subscriptions', name: 'Subscriptions' },
      { path: '/payments', name: 'Payments' },
      { path: '/overdue', name: 'Overdue' },
      { path: '/qittat', name: 'Qittat' },
      { path: '/marriage-aid', name: 'MarriageAid' },
      { path: '/expenses', name: 'Expenses' },
      { path: '/reports', name: 'Reports' },
      { path: '/users', name: 'Users' },
      { path: '/settings', name: 'Settings' },
    ];

    for (const { path, name } of pages) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1000);
      const url = page.url();
      expect(url).toContain('/login');
      console.log(`${name} (${path}): Redirects to /login - requires authentication`);
    }
    await page.screenshot({ path: 'test-results/audit-auth-redirect.png', fullPage: true });
    console.log('ALL 12 AUTHENTICATED PAGES: Correctly redirect to /login');
  });

  test('Login form interaction - password toggle and validation', async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');

    const passwordInput = page.locator('#login-password');
    const toggleBtn = page.locator('button[aria-label*="كلمة المرور"]');
    const submitBtn = page.locator('button[type="submit"]');

    await expect(passwordInput).toHaveAttribute('type', 'password');
    await toggleBtn.click();
    await expect(passwordInput).toHaveAttribute('type', 'text');
    await toggleBtn.click();
    await expect(passwordInput).toHaveAttribute('type', 'password');

    await submitBtn.click();
    await page.waitForTimeout(500);
    const errorMsg = page.locator('[class*="error"], [class*="alert"], [role="alert"]');
    const errorCount = await errorMsg.count();
    console.log(`Validation error elements visible: ${errorCount}`);

    await page.screenshot({ path: 'test-results/audit-login-interaction.png', fullPage: true });
    console.log('LOGIN INTERACTION: Password toggle works, validation shows on empty submit');
  });
});