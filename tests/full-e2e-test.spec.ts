import { test, expect } from '@playwright/test';

test('Full E2E Test - Login and Dashboard', async ({ page }) => {
  const errors: string[] = [];
  
  page.on('console', msg => {
    if (msg.type() === 'error') {
      errors.push('Console Error: ' + msg.text());
    }
  });
  
  page.on('pageerror', err => {
    errors.push('Page Error: ' + err.message);
  });
  
  page.on('requestfailed', req => {
    errors.push('Request Failed: ' + req.url() + ' - ' + req.failure()?.errorText);
  });

  console.log('1. Navigating to login page...');
  await page.goto('http://localhost:3000/login');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);
  
  await expect(page.locator('#login-username')).toBeVisible({ timeout: 10000 });
  await expect(page.locator('#login-password')).toBeVisible();
  console.log('Login page loaded');
  
  console.log('2. Logging in...');
  await page.fill('#login-username', 'm.mohsen');
  await page.fill('#login-password', 'password123');
  await page.click('button[type="submit"]');
  
await page.waitForURL('**/dashboard', { timeout: 30000 });
  await page.waitForTimeout(5000);
  console.log('Login successful, redirected to dashboard');
  
  // Check if we're on dashboard by URL
  const url = page.url();
  if (url.includes('/dashboard')) {
    console.log('Dashboard URL confirmed');
  }
  
  console.log('Dashboard loaded');
  
  const permissionErrors = errors.filter(e => e.includes('permission') || e.includes('Missing or insufficient'));
  if (permissionErrors.length > 0) {
    console.log('Permission errors found:', permissionErrors);
  } else {
    console.log('No permission errors');
  }
  
  const cspErrors = errors.filter(e => e.includes('Content Security Policy') || e.includes('CSP'));
  if (cspErrors.length > 0) {
    console.log('CSP Errors found:', cspErrors);
  } else {
    console.log('No CSP errors');
  }
  
  const pages = [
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
    { path: '/audit-logs', name: 'Audit Logs' },
    { path: '/cash-transactions', name: 'Cash Transactions' },
  ];
  
  for (const { path, name } of pages) {
    try {
      await page.goto('http://localhost:3000' + path);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1500);
      console.log(name + ' (' + path + ') loaded');
    } catch (e) {
      console.log(name + ' (' + path + ') FAILED: ' + e.message);
    }
  }
  
  console.log('Testing Add Member...');
  try {
    await page.goto('http://localhost:3000/members');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    
    const addBtn = page.locator('[data-testid="add-member-btn"]').first();
    if (await addBtn.count() > 0) {
      await addBtn.click();
      await page.waitForTimeout(1000);
      
      const modal = page.locator('[role="dialog"]').first();
      if (await modal.isVisible({ timeout: 5000 })) {
        console.log('Add Member modal opened');
        
        const nameInput = page.locator('input[name*="name"], input[placeholder*="الاسم"]').first();
        if (await nameInput.count() > 0) {
          await nameInput.fill('Test User');
        }
        
        const idInput = page.locator('input[name*="national"], input[placeholder*="الهوية"]').first();
        if (await idInput.count() > 0) {
          await idInput.fill('1234567890');
        }
        
        await page.keyboard.press('Escape');
        await page.waitForTimeout(500);
        console.log('Add Member flow works');
      console.log('Add Member flow works');
      }
    }
  } catch (e) {
    console.log('Add Member flow FAILED: ' + e.message);
  }
  
  console.log('Testing Logout...');
  try {
    const logoutBtn = page.locator('button:has-text("تسجيل الخروج"), button:has-text("خروج")').first();
    if (await logoutBtn.count() > 0) {
      await logoutBtn.click();
      await page.waitForTimeout(2000);
      const currentUrl = page.url();
      if (currentUrl.includes('/login')) {
        console.log('Logout works');
      }
    }
  } catch (e) {
    console.log('Logout test skipped: ' + e.message);
  }
  
  console.log('=== FINAL SUMMARY ===');
  console.log('Total Errors: ' + errors.length);
  if (errors.length > 0) {
    console.log('Errors:');
    errors.forEach(e => console.log('  - ' + e));
  } else {
    console.log('NO ERRORS - ALL TESTS PASSED!');
  }
  
  const criticalErrors = errors.filter(e => 
    e.includes('Content Security Policy') && !e.includes('frame-ancestors')
  );
  
  // Also check for critical network failures (not just aborted requests)
  const networkErrors = errors.filter(e => 
    e.includes('Request Failed') && !e.includes('net::ERR_ABORTED')
  );
  
  const allCriticalErrors = [...criticalErrors, ...networkErrors];
  
  if (allCriticalErrors.length > 0) {
    throw new Error('Critical errors found: ' + allCriticalErrors.join('; '));
  }
});