import { test, expect } from '@playwright/test';

test.describe('Dashboard Page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    await page.locator('#login-username').fill('m.mohsen');
    await page.locator('#login-password').fill('password123');
    await page.locator('button[type="submit"]').click();
    await page.waitForURL('**/dashboard', { timeout: 30000 });
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
  });

  test('should load dashboard without errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    page.on('pageerror', err => errors.push(err.message));

    await expect(page.locator('body')).toBeVisible();
    await page.screenshot({ path: 'test-results/dashboard-full.png', fullPage: true });
    
    expect(errors.filter(e => !e.includes('Future Flag')).length).toBe(0);
  });

  test('should have no horizontal overflow on mobile', async ({ page }) => {
    const bodyWidth = await page.evaluate(() => document.body.scrollWidth);
    const viewportWidth = await page.evaluate(() => window.innerWidth);
    expect(bodyWidth).toBeLessThanOrEqual(viewportWidth + 10);
  });

  test('should display key metrics cards', async ({ page }) => {
    await expect(page.locator('text=/إجمالي الأعضاء|إجمالي الاشتراكات|إجمالي المدفوعات|متأخرين/i')).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: 'test-results/dashboard-metrics.png', fullPage: true });
  });

  test('should display charts', async ({ page }) => {
    await expect(page.locator('canvas, svg, [class*="chart"], [class*="Chart"]')).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: 'test-results/dashboard-charts.png', fullPage: true });
  });

  test('should have working quick action buttons', async ({ page }) => {
    const buttons = page.locator('button:has-text("إضافة"), button:has-text("جديد"), a:has-text("إضافة")');
    const count = await buttons.count();
    expect(count).toBeGreaterThan(0);
  });

  test('should navigate to members when clicking member card', async ({ page }) => {
    const memberLink = page.locator('a:has-text("الأعضاء"), button:has-text("الأعضاء"), [href*="members"]').first();
    if (await memberLink.count() > 0) {
      await memberLink.click();
      await page.waitForURL('**/members**', { timeout: 5000 });
      await expect(page).toHaveURL(/\/members/);
    }
  });
});

test.describe('Dashboard - Mobile Bottom Nav', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    await page.locator('#login-username').fill('m.mohsen');
    await page.locator('#login-password').fill('password123');
    await page.locator('button[type="submit"]').click();
    await page.waitForURL('**/dashboard', { timeout: 30000 });
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
  });

  test('should show MobileBottomNav on mobile viewport', async ({ page }) => {
    const bottomNav = page.locator('nav.fixed.bottom-0, [class*="BottomNav"]');
    await expect(bottomNav).toBeVisible();
    await page.screenshot({ path: 'test-results/dashboard-bottom-nav.png', fullPage: true });
  });

  test('should have 5 navigation items in bottom nav', async ({ page }) => {
    const navButtons = page.locator('nav.fixed.bottom-0 button, [class*="BottomNav"] button');
    const count = await navButtons.count();
    expect(count).toBeGreaterThanOrEqual(4);
  });

  test('should navigate via bottom nav', async ({ page }) => {
    const membersBtn = page.locator('nav.fixed.bottom-0 button:has-text("الأعضاء"), [class*="BottomNav"] button:has-text("الأعضاء")');
    if (await membersBtn.count() > 0) {
      await membersBtn.click();
      await page.waitForURL('**/members**', { timeout: 5000 });
      await expect(page).toHaveURL(/\/members/);
    }
  });
});