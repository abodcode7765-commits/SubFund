import { test, expect } from '@playwright/test';

test.describe('Initialize Passwords and Login', () => {
  test('initialize passwords and login as fund manager', async ({ page }) => {
    // Capture console errors
    page.on('console', msg => console.log('BROWSER CONSOLE:', msg.type(), msg.text()));
    page.on('pageerror', err => console.log('PAGE ERROR:', err.message));
    
    await page.goto('/login');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(3000);
    
    // Debug: log all buttons on page
    const buttons = await page.locator('button').all();
    console.log('Number of buttons:', buttons.length);
    for (const btn of buttons) {
      const text = await btn.textContent();
      console.log('Button text:', text);
    }
    
    // Click initialize passwords button
    const initBtn = page.locator('button:has-text("تهيئة كلمات المرور للمستخدمين الحاليين")');
    await expect(initBtn).toBeVisible({ timeout: 10000 });
    await initBtn.click();
    
    // Wait for initialization to complete (button shows loading state then success)
    await page.waitForTimeout(8000);
    
    // Check success message
    const successMsg = page.locator('text=تم تهيئة');
    await expect(successMsg).toBeVisible({ timeout: 10000 });
    console.log('Passwords initialized successfully');
    
    // Now try login
    await page.locator('#login-username').fill('m.mohsen');
    await page.locator('#login-password').fill('password123');
    
    // Listen for console messages
    page.on('console', msg => console.log('BROWSER CONSOLE:', msg.type(), msg.text()));
    page.on('pageerror', err => console.log('PAGE ERROR:', err.message));
    
    await page.locator('button[type="submit"]').click();
    
    // Wait for either navigation or error message
    await page.waitForTimeout(5000);
    
    // Check current URL
    const url = page.url();
    console.log('Current URL after login:', url);
    
    // Check for error message
    const errorMsg = page.locator('text=اسم المستخدم أو كلمة المرور غير صحيحة, text=حدث خطأ');
    if (await errorMsg.count() > 0) {
      const errorText = await errorMsg.first().textContent();
      console.log('Login error:', errorText);
    }
    
    // Check for dashboard elements
    const dashboardElements = page.locator('text=لوحة التحكم, text=إدارة الأعضاء, text=إحصائيات');
    if (await dashboardElements.count() > 0) {
      console.log('Dashboard elements found!');
    }
    
    // Check cookies
    const cookies = await page.context().cookies();
    const sessionCookie = cookies.find(c => c.name === 'sf_session');
    console.log('Session cookie:', sessionCookie ? 'exists' : 'missing');
    if (sessionCookie) console.log('Cookie value:', sessionCookie.value.substring(0, 20) + '...');
    
    // Check localStorage
    const localStorage = await page.evaluate(() => Object.fromEntries(Object.entries(localStorage)));
    console.log('localStorage:', JSON.stringify(localStorage));
    
    // Check if error is displayed
    const pageError = await page.locator('.error-message, [role="alert"]').first();
    if (await pageError.count() > 0) {
      const errorText = await pageError.textContent();
      console.log('Page error element:', errorText);
    }
    
    // Verify we're on dashboard
    expect(url).toContain('/dashboard');
  });
});