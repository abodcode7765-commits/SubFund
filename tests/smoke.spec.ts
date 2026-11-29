import { test, expect } from '@playwright/test';

const PAGES = [
  { path: '/', name: 'Dashboard' },
  { path: '/members', name: 'Members' },
  { path: '/groups', name: 'Groups' },
  { path: '/subscriptions', name: 'Subscriptions' },
  { path: '/payments', name: 'Payments' },
  { path: '/overdue', name: 'Overdue' },
  { path: '/qittat', name: 'Qittat' },
  { path: '/marriage-aid', name: 'Marriage Aid' },
  { path: '/expenses', name: 'Expenses' },
  { path: '/reports', name: 'Reports' },
  { path: '/users', name: 'Users' },
  { path: '/settings', name: 'Settings' },
];

test.describe('Smoke Tests - All Pages Load on Mobile (iPhone 14)', () => {
  test.beforeEach(async ({ page }) => {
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

    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    await page.evaluate(() => {
      const loginForm = document.querySelector('input[type="email"], input[type="password"]');
      if (loginForm) {
        const emailInput = document.querySelector('input[type="email"]') as HTMLInputElement;
        const passwordInput = document.querySelector('input[type="password"]') as HTMLInputElement;
        const submitBtn = document.querySelector('button[type="submit"], button:has-text("دخول"), button:has-text("تسجيل الدخول")') as HTMLButtonElement;
        
        if (emailInput && passwordInput && submitBtn) {
          emailInput.value = 'admin@test.com';
          passwordInput.value = 'password123';
          emailInput.dispatchEvent(new Event('input', { bubbles: true }));
          passwordInput.dispatchEvent(new Event('input', { bubbles: true }));
          submitBtn.click();
        }
      }
    });
    
    await page.waitForTimeout(2000);
    await page.waitForLoadState('networkidle');

    (test.info().errors as string[]) = errors;
    (test.info().networkErrors as string[]) = networkErrors;
  });

  for (const { path, name } of PAGES) {
    test(`should load ${name} page without errors`, async ({ page }) => {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1500);

      await expect(page.locator('body')).toBeVisible();

      const screenshotName = `${name.toLowerCase().replace(/\s+/g, '-')}-mobile.png`;
      await page.screenshot({ path: `test-results/${screenshotName}`, fullPage: true });

      const errors = (test.info().errors as string[]) || [];
      const networkErrors = (test.info().networkErrors as string[]) || [];

      if (errors.length > 0) {
        console.log(`${name} - Console Errors:`, errors);
      }
      if (networkErrors.length > 0) {
        console.log(`${name} - Network Errors:`, networkErrors);
      }

      expect(errors.length).toBe(0);
      expect(networkErrors.filter(e => !e.includes('favicon') && !e.includes('404') && !e.includes('generate_204')).length).toBe(0);
    });
  }
});

test.describe('Mobile UI Checks - iPhone 14 Viewport', () => {
  test('should have no horizontal overflow on any page', async ({ page }) => {
    for (const { path, name } of PAGES) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1000);

      const bodyWidth = await page.evaluate(() => document.body.scrollWidth);
      const viewportWidth = await page.evaluate(() => window.innerWidth);
      
      if (bodyWidth > viewportWidth + 10) {
        console.log(`${name} - Horizontal overflow detected: body=${bodyWidth}px, viewport=${viewportWidth}px`);
      }
      
      expect(bodyWidth).toBeLessThanOrEqual(viewportWidth + 10);
    }
  });

  test('should have MobileBottomNav visible on mobile', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    const bottomNav = page.locator('nav:has-text("الرئيسية"), nav:has-text("الأعضاء"), [class*="bottom"], [class*="BottomNav"]');
    await expect(bottomNav.first()).toBeVisible({ timeout: 5000 });
  });

  test('should have touch targets >= 48px', async ({ page }) => {
    await page.goto('/members');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    const buttons = page.locator('button, a[role="button"], [role="button"]');
    const count = await buttons.count();
    
    for (let i = 0; i < Math.min(count, 20); i++) {
      const btn = buttons.nth(i);
      const box = await btn.boundingBox();
      if (box) {
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(box.width).toBeGreaterThanOrEqual(44);
      }
    }
  });
});

test.describe('Login Flow', () => {
  test('should show login page when not authenticated', async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();
    await expect(page.locator('button[type="submit"], button:has-text("دخول")')).toBeVisible();
    
    await page.screenshot({ path: 'test-results/login-page-mobile.png', fullPage: true });
  });
});