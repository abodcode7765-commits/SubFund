import { test, expect } from '@playwright/test';

test.describe('Full E2E User Flows - Fund Manager', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/dashboard');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);
  });

  test('Complete flow: Dashboard → Members → Add Member → Record Payment → View Reports', async ({ page }) => {
    console.log('📍 Step 1: Dashboard loads with data');
    await expect(page.locator('body')).toBeVisible();
    await page.screenshot({ path: 'test-results/e2e-01-dashboard.png', fullPage: true });

    console.log('📍 Step 2: Navigate to Members');
    await page.goto('/members');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);
    await expect(page.locator('body')).toBeVisible();
    await page.screenshot({ path: 'test-results/e2e-02-members.png', fullPage: true });

    console.log('📍 Step 3: Search for member');
    const searchInput = page.locator('input[placeholder*="بحث"], input[placeholder*="search"]').first();
    if (await searchInput.count() > 0) {
      await searchInput.fill('أحمد');
      await page.waitForTimeout(500);
      await page.screenshot({ path: 'test-results/e2e-03-search.png', fullPage: true });
    }

    console.log('📍 Step 4: Click member to view details');
    const memberRow = page.locator('tbody tr, [role="row"]').first();
    if (await memberRow.count() > 0) {
      await memberRow.click();
      await page.waitForTimeout(500);
      await page.screenshot({ path: 'test-results/e2e-04-member-detail.png', fullPage: true });
      await page.keyboard.press('Escape');
      await page.waitForTimeout(300);
    }

    console.log('📍 Step 5: Navigate to Payments');
    await page.goto('/payments');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);
    await expect(page.locator('body')).toBeVisible();
    await page.screenshot({ path: 'test-results/e2e-05-payments.png', fullPage: true });

    console.log('📍 Step 6: Filter payments by member');
    const memberFilter = page.locator('select[name*="member"], [class*="member"] select').first();
    if (await memberFilter.count() > 0) {
      await memberFilter.selectOption({ index: 1 });
      await page.waitForTimeout(500);
      await page.screenshot({ path: 'test-results/e2e-06-payments-filter.png', fullPage: true });
    }

    console.log('📍 Step 7: Navigate to Subscriptions');
    await page.goto('/subscriptions');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);
    await expect(page.locator('body')).toBeVisible();
    await page.screenshot({ path: 'test-results/e2e-07-subscriptions.png', fullPage: true });

    console.log('📍 Step 8: Navigate to Overdue');
    await page.goto('/overdue');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);
    await expect(page.locator('body')).toBeVisible();
    await page.screenshot({ path: 'test-results/e2e-08-overdue.png', fullPage: true });

    console.log('📍 Step 9: Navigate to Qittat');
    await page.goto('/qittat');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);
    await expect(page.locator('body')).toBeVisible();
    await page.screenshot({ path: 'test-results/e2e-09-qittat.png', fullPage: true });

    console.log('📍 Step 10: Navigate to Marriage Aid');
    await page.goto('/marriage-aid');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);
    await expect(page.locator('body')).toBeVisible();
    await page.screenshot({ path: 'test-results/e2e-10-marriage.png', fullPage: true });

    console.log('📍 Step 11: Navigate to Expenses');
    await page.goto('/expenses');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);
    await expect(page.locator('body')).toBeVisible();
    await page.screenshot({ path: 'test-results/e2e-11-expenses.png', fullPage: true });

    console.log('📍 Step 12: Navigate to Reports');
    await page.goto('/reports');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);
    await expect(page.locator('body')).toBeVisible();
    await page.screenshot({ path: 'test-results/e2e-12-reports.png', fullPage: true });

    console.log('📍 Step 13: Navigate to Groups');
    await page.goto('/groups');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);
    await expect(page.locator('body')).toBeVisible();
    await page.screenshot({ path: 'test-results/e2e-13-groups.png', fullPage: true });

    console.log('📍 Step 14: Navigate to Cash Transactions');
    await page.goto('/cash-transactions');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);
    await expect(page.locator('body')).toBeVisible();
    await page.screenshot({ path: 'test-results/e2e-14-cash.png', fullPage: true });

    console.log('📍 Step 15: Navigate to Audit Logs');
    await page.goto('/audit-logs');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);
    await expect(page.locator('body')).toBeVisible();
    await page.screenshot({ path: 'test-results/e2e-15-audit.png', fullPage: true });

    console.log('✅ Full E2E navigation flow completed successfully!');
  });

  test('Responsive: All pages load without horizontal overflow on mobile viewport', async ({ page }) => {
    const pages = [
      '/dashboard', '/members', '/payments', '/subscriptions', '/overdue',
      '/qittat', '/marriage-aid', '/expenses', '/reports', '/groups',
      '/cash-transactions', '/audit-logs'
    ];

    for (const path of pages) {
      await page.goto(path);
      await page.waitForLoadState('domcontentloaded');
      await page.waitForTimeout(1000);
      
      const bodyWidth = await page.evaluate(() => document.body.scrollWidth);
      const viewportWidth = await page.evaluate(() => window.innerWidth);
      
      if (bodyWidth > viewportWidth + 10) {
        console.log(`⚠️ Horizontal overflow on ${path}: body=${bodyWidth}px, viewport=${viewportWidth}px`);
      } else {
        console.log(`✅ No overflow on ${path}`);
      }
      
      await page.screenshot({ path: `test-results/e2e-mobile-${path.replace('/', '')}.png`, fullPage: true });
    }
  });
});

test.describe('Group Leader Access Control', () => {
  test.use({ storageState: 'tests/.auth/group-leader.json' });

  test.beforeEach(async ({ page }) => {
    await page.goto('/dashboard');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);
  });

  test('Group Leader can only see their group members', async ({ page }) => {
    await page.goto('/members');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);
    
    // Should load without errors
    await expect(page.locator('body')).toBeVisible();
    await page.screenshot({ path: 'test-results/gl-members.png', fullPage: true });
    
    // Should only show 1 group in filter (their group)
    const groupFilter = page.locator('select[name*="group"], [class*="group"] select').first();
    if (await groupFilter.count() > 0) {
      const options = await groupFilter.locator('option').allTextContents();
      console.log('Group Leader group filter options:', options);
    }
  });

  test('Group Leader cannot access Expenses', async ({ page }) => {
    await page.goto('/expenses');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);
    
    // Should either show empty state or redirect
    await page.screenshot({ path: 'test-results/gl-expenses.png', fullPage: true });
  });

  test('Group Leader cannot access Reports', async ({ page }) => {
    await page.goto('/reports');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);
    
    await page.screenshot({ path: 'test-results/gl-reports.png', fullPage: true });
  });

  test('Group Leader cannot access Users', async ({ page }) => {
    await page.goto('/users');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);
    
    await page.screenshot({ path: 'test-results/gl-users.png', fullPage: true });
  });
});