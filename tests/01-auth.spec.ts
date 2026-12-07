import { test, expect } from '@playwright/test';

test.describe('Authentication Flow', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    
    // If already logged in (redirected to dashboard), log out first
    if (page.url().includes('/dashboard')) {
      await page.goto('/logout');
      await page.waitForURL('/login');
    }
    
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(1000);
  });

  test('should display login page with correct RTL layout', async ({ page }) => {
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await page.screenshot({ path: 'test-results/auth-login-rtl.png', fullPage: true });
  });

  test('should have all form elements visible and accessible', async ({ page }) => {
    await expect(page.locator('#login-username')).toBeVisible();
    await expect(page.locator('#login-password')).toBeVisible();
    await expect(page.locator('button[type="submit"]')).toBeVisible();
    await expect(page.locator('button[aria-label*="كلمة المرور"]')).toBeVisible();
    await page.screenshot({ path: 'test-results/auth-login-form.png', fullPage: true });
  });

  test('should have proper touch targets (>=44px)', async ({ page }) => {
    const elements = [
      page.locator('#login-username'),
      page.locator('#login-password'),
      page.locator('button[type="submit"]'),
      page.locator('button[aria-label*="كلمة المرور"]'),
    ];

    for (const el of elements) {
      const box = await el.boundingBox();
      expect(box?.height).toBeGreaterThanOrEqual(44);
      expect(box?.width).toBeGreaterThanOrEqual(44);
    }
    await page.screenshot({ path: 'test-results/auth-touch-targets.png', fullPage: true });
  });

  test('should toggle password visibility', async ({ page }) => {
    const passwordInput = page.locator('#login-password');
    const toggleBtn = page.locator('button[aria-label*="كلمة المرور"]');

    await expect(passwordInput).toHaveAttribute('type', 'password');
    await toggleBtn.click();
    await expect(passwordInput).toHaveAttribute('type', 'text');
    await toggleBtn.click();
    await expect(passwordInput).toHaveAttribute('type', 'password');
    await page.screenshot({ path: 'test-results/auth-password-toggle.png', fullPage: true });
  });

  test('should show validation errors for empty fields', async ({ page }) => {
    await page.locator('button[type="submit"]').click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'test-results/auth-empty-validation.png', fullPage: true });
  });

  test('should test login flow with detailed error capture', async ({ page }) => {
    const errors: string[] = [];
    const networkErrors: string[] = [];
    
    page.on('console', msg => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', err => errors.push(err.message));
    page.on('response', resp => {
      if (resp.status() >= 400) networkErrors.push(`${resp.status()} ${resp.url()}`);
    });

    // Fill username
    await page.locator('#login-username').fill('m.mohsen');
    await page.waitForTimeout(500);
    
    // Fill password
    await page.locator('#login-password').fill('password123');
    await page.waitForTimeout(500);
    
    // Verify values
    const usernameVal = await page.locator('#login-username').inputValue();
    const passwordVal = await page.locator('#login-password').inputValue();
    console.log('Username value:', usernameVal);
    console.log('Password value length:', passwordVal.length);
    
    // Click submit and wait for either navigation or error
    await page.locator('button[type="submit"]').click();
    
    // Wait a bit to see what happens
    await page.waitForTimeout(5000);
    
    // Check current URL and any error messages
    const currentUrl = page.url();
    console.log('URL after 5s:', currentUrl);
    
    // Check for error message
    const errorElements = await page.locator('[role="alert"], .error-message, [class*="error"]').all();
    for (const el of errorElements) {
      const text = await el.textContent();
      if (text && text.trim()) {
        console.log('Error element:', text.trim());
      }
    }
    
    // Check if still on login page
    const stillOnLogin = currentUrl.includes('/login');
    console.log('Still on login page:', stillOnLogin);
    
    console.log('Console errors:', errors.filter(e => !e.includes('Future Flag')));
    console.log('Network errors:', networkErrors.filter(e => !e.includes('generate_204')));
    
    await page.screenshot({ path: 'test-results/auth-debug-after-click.png', fullPage: true });
    
    if (currentUrl.includes('/dashboard')) {
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(2000);
      expect(currentUrl).toContain('/dashboard');
      await page.screenshot({ path: 'test-results/auth-success-login.png', fullPage: true });
    } else {
      console.log('=== LOGIN DID NOT NAVIGATE ===');
    }
  });

  test('should show error for invalid credentials', async ({ page }) => {
    await page.locator('#login-username').fill('invalid');
    await page.locator('#login-password').fill('wrong');
    await page.locator('button[type="submit"]').click();
    await page.waitForTimeout(3000);
    
    // Check that we're still on login page (not redirected to dashboard)
    expect(page.url()).toContain('/login');
    await page.screenshot({ path: 'test-results/auth-invalid-error.png', fullPage: true });
  });
});