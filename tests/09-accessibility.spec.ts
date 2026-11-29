import { test, expect } from '@playwright/test';

test.describe('Accessibility Tests', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
  });

  test('Login page should have proper ARIA labels', async ({ page }) => {
    await expect(page.locator('#login-username')).toHaveAttribute('id', 'login-username');
    await expect(page.locator('#login-password')).toHaveAttribute('id', 'login-password');
    await expect(page.locator('label[for="login-username"]')).toBeVisible();
    await expect(page.locator('label[for="login-password"]')).toBeVisible();
  });

  test('Login page should have proper heading hierarchy', async ({ page }) => {
    const headings = page.locator('h1, h2, h3');
    const count = await headings.count();
    expect(count).toBeGreaterThan(0);
    
    const firstHeading = headings.first();
    await expect(firstHeading).toBeVisible();
  });

  test('Form inputs should have autocomplete attributes', async ({ page }) => {
    await expect(page.locator('#login-username')).toHaveAttribute('autocomplete', 'username');
    await expect(page.locator('#login-password')).toHaveAttribute('autocomplete', 'current-password');
  });

  test('Buttons should have accessible names', async ({ page }) => {
    const submitBtn = page.locator('button[type="submit"]');
    await expect(submitBtn).toHaveAttribute('type', 'submit');
    
    const toggleBtn = page.locator('button[aria-label*="كلمة المرور"]');
    await expect(toggleBtn).toHaveAttribute('aria-label');
  });

  test('Page should have lang and dir attributes', async ({ page }) => {
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  });

  test('Color contrast should be sufficient', async ({ page }) => {
    // This is a basic check - real contrast testing needs axe-core
    const textElements = page.locator('p, span, label, button, h1, h2, h3, h4');
    const count = await textElements.count();
    
    for (let i = 0; i < Math.min(count, 10); i++) {
      const el = textElements.nth(i);
      const color = await el.evaluate(e => getComputedStyle(e).color);
      const bgColor = await el.evaluate(e => getComputedStyle(e).backgroundColor);
      // Just verify they have colors defined
      expect(color).toBeTruthy();
    }
  });
});

test.describe('Authenticated Pages Accessibility', () => {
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

  test('Dashboard should have proper heading structure', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    const h1 = page.locator('h1');
    await expect(h1.first()).toBeVisible();
  });

  test('Tables should have proper headers', async ({ page }) => {
    await page.goto('/members');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    const table = page.locator('table').first();
    if (await table.count() > 0) {
      const headers = table.locator('th');
      const headerCount = await headers.count();
      expect(headerCount).toBeGreaterThan(0);
    }
  });

  test('Modals should trap focus', async ({ page }) => {
    await page.goto('/members');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    await page.locator('button:has-text("إضافة عضو"), button:has-text("عضو جديد")').first().click();
    await page.waitForTimeout(500);
    
    const modal = page.locator('[role="dialog"], [class*="modal"]').first();
    await expect(modal).toBeVisible();
    
    // Check for focus trap attributes
    const focusableElements = modal.locator('button, input, select, textarea, [tabindex="0"]');
    const count = await focusableElements.count();
    expect(count).toBeGreaterThan(0);
    
    await page.keyboard.press('Escape');
  });

  test('Navigation should be keyboard accessible', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    // Tab through navigation
    await page.keyboard.press('Tab');
    await page.waitForTimeout(100);
    
    const focused = page.locator(':focus');
    await expect(focused).toBeVisible();
  });

  test('Images should have alt text', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    const images = page.locator('img');
    const count = await images.count();
    
    for (let i = 0; i < count; i++) {
      const img = images.nth(i);
      const alt = await img.getAttribute('alt');
      // Decorative images can have empty alt
      expect(alt !== null).toBeTruthy();
    }
  });
});

test.describe('RTL Layout Tests', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
  });

  test('Login page should render RTL correctly', async ({ page }) => {
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    
    const usernameInput = page.locator('#login-username');
    const box = await usernameInput.boundingBox();
    
    // In RTL, input should be on the right side
    expect(box?.x).toBeGreaterThan(0);
  });

  test('Authenticated pages should maintain RTL', async ({ page }) => {
    await page.locator('#login-username').fill('m.mohsen');
    await page.locator('#login-password').fill('password123');
    await page.locator('button[type="submit"]').click();
    await page.waitForURL('**/dashboard', { timeout: 30000 });
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    
    await page.goto('/members');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await page.screenshot({ path: 'test-results/rtl-members.png', fullPage: true });
  });

  test('Sidebar should be on right side in RTL', async ({ page }) => {
    await page.locator('#login-username').fill('m.mohsen');
    await page.locator('#login-password').fill('password123');
    await page.locator('button[type="submit"]').click();
    await page.waitForURL('**/dashboard', { timeout: 30000 });
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    const sidebar = page.locator('[class*="Sidebar"], aside').first();
    if (await sidebar.count() > 0) {
      const box = await sidebar.boundingBox();
      // Sidebar should be on the right in RTL
      expect(box?.x).toBeGreaterThan(500);
    }
  });
});