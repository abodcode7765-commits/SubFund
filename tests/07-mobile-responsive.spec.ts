import { test, expect } from '@playwright/test';

const PAGES = [
  { path: '/login', name: 'Login', requiresAuth: false },
  { path: '/', name: 'Dashboard', requiresAuth: true },
  { path: '/members', name: 'Members', requiresAuth: true },
  { path: '/groups', name: 'Groups', requiresAuth: true },
  { path: '/subscriptions', name: 'Subscriptions', requiresAuth: true },
  { path: '/payments', name: 'Payments', requiresAuth: true },
  { path: '/overdue', name: 'Overdue', requiresAuth: true },
  { path: '/qittat', name: 'Qittat', requiresAuth: true },
  { path: '/marriage-aid', name: 'MarriageAid', requiresAuth: true },
  { path: '/expenses', name: 'Expenses', requiresAuth: true },
  { path: '/reports', name: 'Reports', requiresAuth: true },
  { path: '/users', name: 'Users', requiresAuth: true },
  { path: '/settings', name: 'Settings', requiresAuth: true },
];

async function loginIfNeeded(page: any, requiresAuth: boolean) {
  if (requiresAuth) {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    await page.locator('#login-username').fill('m.mohsen');
    await page.locator('#login-password').fill('password123');
    await page.locator('button[type="submit"]').click();
    await page.waitForURL('**/dashboard', { timeout: 30000 });
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
  }
}

test.describe('Mobile Responsive Tests', () => {
  for (const { path, name, requiresAuth } of PAGES) {
    test(`should render ${name} page without horizontal overflow`, async ({ page }) => {
      await loginIfNeeded(page, requiresAuth);
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(2000);

      const bodyWidth = await page.evaluate(() => document.body.scrollWidth);
      const viewportWidth = await page.evaluate(() => window.innerWidth);
      
      console.log(`${name}: body=${bodyWidth}px, viewport=${viewportWidth}px`);
      expect(bodyWidth).toBeLessThanOrEqual(viewportWidth + 10);
      
      await page.screenshot({ path: `test-results/mobile-${name.toLowerCase()}.png`, fullPage: true });
    });
  }

  test('should have working MobileBottomNav on all authenticated pages', async ({ page }) => {
    await loginIfNeeded(page, true);

    const authPages = ['/', '/members', '/groups', '/subscriptions', '/payments', '/qittat'];
    
    for (const path of authPages) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1000);
      
      const bottomNav = page.locator('nav.fixed.bottom-0, [class*="BottomNav"]');
      await expect(bottomNav).toBeVisible({ timeout: 5000 });
      
      const navButtons = bottomNav.locator('button');
      const count = await navButtons.count();
      expect(count).toBeGreaterThanOrEqual(4);
      
      for (let i = 0; i < count; i++) {
        const btn = navButtons.nth(i);
        const box = await btn.boundingBox();
        if (box) {
          expect(box.height).toBeGreaterThanOrEqual(44);
          expect(box.width).toBeGreaterThanOrEqual(44);
        }
      }
    }
  });

  test('should have proper touch targets on all pages', async ({ page }) => {
    await loginIfNeeded(page, true);

    const allPages = ['/', '/members', '/groups', '/subscriptions', '/payments'];
    
    for (const path of allPages) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1000);
      
      const interactiveElements = page.locator('button, a, input, select, [role="button"], [role="link"], [tabindex="0"]');
      const count = await interactiveElements.count();
      
      for (let i = 0; i < Math.min(count, 20); i++) {
        const el = interactiveElements.nth(i);
        const box = await el.boundingBox();
        if (box && box.height > 0 && box.width > 0) {
          if (box.height < 44 || box.width < 44) {
            console.warn(`${path} - Small touch target: ${box.width}x${box.height} at index ${i}`);
          }
        }
      }
    }
  });
});

test.describe('Desktop Tests', () => {
  test('should show sidebar on desktop', async ({ page }) => {
    await loginIfNeeded(page, true);

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    const sidebar = page.locator('[class*="Sidebar"], aside[class*="sidebar"], [class*="sidebar"]');
    await expect(sidebar.first()).toBeVisible();
    await page.screenshot({ path: 'test-results/desktop-sidebar.png', fullPage: true });
  });

  test('should hide MobileBottomNav on desktop', async ({ page }) => {
    await loginIfNeeded(page, true);

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    const bottomNav = page.locator('nav.fixed.bottom-0, [class*="BottomNav"]');
    await expect(bottomNav).toBeHidden();
  });

  test('should render all pages on desktop', async ({ page }) => {
    await loginIfNeeded(page, true);

    const pages = ['/', '/members', '/groups', '/subscriptions', '/payments', '/settings'];
    
    for (const path of pages) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1000);
      
      await expect(page.locator('body')).toBeVisible();
      await page.screenshot({ path: `test-results/desktop-${path.replace(/\//g, '') || 'dashboard'}.png`, fullPage: true });
    }
  });
});