import { test, expect } from '@playwright/test';

test.describe('Visual Testing - Authenticated Pages (Mocked Auth)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    await page.evaluate(() => {
      const mockUser = {
        uid: 'test-uid',
        email: 'm.mohsen@supervision-fund.local',
        displayName: 'محمد محسن',
      };
      
      const mockSystemUser = {
        id: 'usr-1',
        name: 'محمد محسن',
        username: 'm.mohsen',
        role: 'مدير الصندوق',
        groupName: 'جميع المجموعات',
        permissions: [
          'dashboard', 'members', 'groups', 'subscriptions', 'payments',
          'overdue', 'qittat', 'marriage-aid', 'expenses', 'reports',
          'users', 'settings'
        ],
        status: 'نشط',
        createdAt: '2022-01-10',
      };

      window.localStorage.setItem('mockAuth', JSON.stringify({
        user: mockSystemUser,
        firebaseUser: mockUser,
        loading: false,
      }));
    });

    await page.reload();
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
  });

  const PAGES = [
    { path: '/', name: 'Dashboard', checkSelector: '[class*="dashboard"], h1:has-text("الرئيسية")' },
    { path: '/members', name: 'Members', checkSelector: '[class*="member"], h1:has-text("الأعضاء")' },
    { path: '/groups', name: 'Groups', checkSelector: '[class*="group"], h1:has-text("المجموعات")' },
    { path: '/subscriptions', name: 'Subscriptions', checkSelector: '[class*="subscription"], h1:has-text("الاشتراكات")' },
    { path: '/payments', name: 'Payments', checkSelector: '[class*="payment"], h1:has-text("السداد")' },
    { path: '/overdue', name: 'Overdue', checkSelector: '[class*="overdue"], h1:has-text("المتأخرين")' },
    { path: '/qittat', name: 'Qittat', checkSelector: '[class*="qittat"], h1:has-text("القطات")' },
    { path: '/marriage-aid', name: 'Marriage Aid', checkSelector: '[class*="marriage"], h1:has-text("معونة")' },
    { path: '/expenses', name: 'Expenses', checkSelector: '[class*="expense"], h1:has-text("المصروفات")' },
    { path: '/reports', name: 'Reports', checkSelector: '[class*="report"], h1:has-text("التقارير")' },
    { path: '/users', name: 'Users', checkSelector: '[class*="user"], h1:has-text("المستخدمين")' },
    { path: '/settings', name: 'Settings', checkSelector: '[class*="setting"], h1:has-text("الإعدادات")' },
  ];

  for (const { path, name, checkSelector } of PAGES) {
    test(`should load ${name} page on iPhone 14`, async ({ page }) => {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(2000);

      await page.screenshot({ path: `test-results/${name.toLowerCase()}-iphone14.png`, fullPage: true });

      const bodyWidth = await page.evaluate(() => document.body.scrollWidth);
      const viewportWidth = await page.evaluate(() => window.innerWidth);
      expect(bodyWidth).toBeLessThanOrEqual(viewportWidth + 10);

      const bottomNav = page.locator('nav.fixed.bottom-0, [class*="BottomNav"]');
      await expect(bottomNav).toBeVisible({ timeout: 5000 });
    });
  }

  test('should have working mobile bottom nav navigation', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    const navButtons = page.locator('nav.fixed.bottom-0 button, [class*="BottomNav"] button');
    const count = await navButtons.count();
    
    for (let i = 0; i < Math.min(count, 5); i++) {
      const btn = navButtons.nth(i);
      await expect(btn).toBeVisible();
      const box = await btn.boundingBox();
      if (box) {
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(box.width).toBeGreaterThanOrEqual(44);
      }
    }
    
    await page.screenshot({ path: 'test-results/mobile-bottom-nav-iphone14.png', fullPage: true });
  });

  test('should have sidebar on desktop viewport', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    const sidebar = page.locator('[class*="Sidebar"], aside, [class*="sidebar"]');
    await expect(sidebar.first()).toBeVisible();
    
    await page.screenshot({ path: 'test-results/desktop-sidebar.png', fullPage: true });
  });
});

test.describe('Login Page Visual Details', () => {
  test('should have proper RTL layout', async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    const htmlDir = await page.getAttribute('html', 'dir');
    const htmlLang = await page.getAttribute('html', 'lang');
    
    expect(htmlDir).toBe('rtl');
    expect(htmlLang).toBe('ar');
    
    await page.screenshot({ path: 'test-results/login-rtl-check.png', fullPage: true });
  });

  test('should have proper form styling', async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    const usernameInput = page.locator('#login-username');
    const passwordInput = page.locator('#login-password');
    const submitBtn = page.locator('button[type="submit"]');
    const showPasswordBtn = page.locator('button[aria-label*="كلمة المرور"]');

    await expect(usernameInput).toBeVisible();
    await expect(passwordInput).toBeVisible();
    await expect(submitBtn).toBeVisible();
    await expect(showPasswordBtn).toBeVisible();

    const usernameBox = await usernameInput.boundingBox();
    const passwordBox = await passwordInput.boundingBox();
    const submitBox = await submitBtn.boundingBox();

    expect(usernameBox?.height).toBeGreaterThanOrEqual(44);
    expect(passwordBox?.height).toBeGreaterThanOrEqual(44);
    expect(submitBox?.height).toBeGreaterThanOrEqual(44);

    await page.screenshot({ path: 'test-results/login-form-styling.png', fullPage: true });
  });

  test('should show password toggle functionality', async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    const passwordInput = page.locator('#login-password');
    const showPasswordBtn = page.locator('button[aria-label*="كلمة المرور"]');

    await expect(passwordInput).toHaveAttribute('type', 'password');
    
    await showPasswordBtn.click();
    await expect(passwordInput).toHaveAttribute('type', 'text');
    
    await showPasswordBtn.click();
    await expect(passwordInput).toHaveAttribute('type', 'password');
    
    await page.screenshot({ path: 'test-results/login-password-toggle.png', fullPage: true });
  });
});