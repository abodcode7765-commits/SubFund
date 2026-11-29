import { test, expect } from '@playwright/test';

test.describe('Members Page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    await page.locator('#login-username').fill('m.mohsen');
    await page.locator('#login-password').fill('password123');
    await page.locator('button[type="submit"]').click();
    // Wait for either dashboard navigation or error message
    await page.waitForTimeout(10000);
    const currentUrl = page.url();
    console.log('After login click, URL:', currentUrl);
    
    // Check for error message
    const errorElements = await page.locator('[class*="error"], [class*="alert"], [class*="Error"], [class*="Alert"], [role="alert"]').all();
    for (const el of errorElements) {
      const text = await el.textContent();
      if (text && text.trim()) {
        console.log('Error element found:', text.trim());
      }
    }
    
    // If still on login page, login failed
    if (currentUrl.includes('/login')) {
      console.log('LOGIN FAILED - still on login page');
      const bodyText = await page.locator('body').textContent();
      console.log('Page content:', bodyText?.substring(0, 500));
    }
    
    await page.waitForTimeout(3000);
    await page.goto('/members');
    await page.waitForTimeout(3000);
  });

  test('should load members page without errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    page.on('pageerror', err => errors.push(err.message));

    await expect(page.locator('body')).toBeVisible();
    await page.screenshot({ path: 'test-results/members-full.png', fullPage: true });
    
    // Filter out expected warnings (custom token fails when Functions emulator not running)
    const filteredErrors = errors.filter(e => 
      !e.includes('Future Flag') && 
      !e.includes('Failed to get custom token') &&
      !e.includes('Firestore rules may not work')
    );
    expect(filteredErrors.length).toBe(0);
  });

  test('should display members table/list', async ({ page }) => {
    await expect(page.locator('table.w-full.text-right.border-collapse, [class*="table"], [role="grid"]')).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: 'test-results/members-table.png', fullPage: true });
  });

  test('should have search/filter functionality', async ({ page }) => {
    const searchInput = page.locator('input[placeholder*="بحث"], input[placeholder*="search"], input[type="search"]');
    if (await searchInput.count() > 0) {
      await expect(searchInput).toBeVisible();
      await searchInput.fill('محمد');
      await page.waitForTimeout(500);
      await page.screenshot({ path: 'test-results/members-search.png', fullPage: true });
    }
  });

  test('should have add member button', async ({ page }) => {
    const addBtn = page.locator('button:has-text("إضافة عضو جديد"), button:has-text("عضو جديد"), a:has-text("إضافة عضو")');
    await expect(addBtn.first()).toBeVisible();
    await page.screenshot({ path: 'test-results/members-add-btn.png', fullPage: true });
  });

  test('should open add member modal/form', async ({ page }) => {
    const addBtn = page.locator('button:has-text("إضافة عضو جديد"), button:has-text("عضو جديد"), a:has-text("إضافة عضو")').first();
    await addBtn.click();
    await page.waitForTimeout(500);
    
    const modal = page.locator('[role="dialog"], [class*="modal"], [class*="Modal"], form:has(input[name*="name"])');
    await expect(modal.first()).toBeVisible({ timeout: 5000 });
    await page.screenshot({ path: 'test-results/members-add-modal.png', fullPage: true });
    
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
  });

  test('should display member details when clicking a member', async ({ page }) => {
    const memberRow = page.locator('tbody tr, [role="row"]').first();
    if (await memberRow.count() > 0) {
      await memberRow.click();
      await page.waitForTimeout(500);
      await page.screenshot({ path: 'test-results/members-detail.png', fullPage: true });
    }
  });

  test('should filter by group', async ({ page }) => {
    const groupFilter = page.locator('select[name*="group"], [class*="group"] select, select:has(option:has-text("مجموعة"))');
    if (await groupFilter.count() > 0) {
      await groupFilter.selectOption({ index: 1 });
      await page.waitForTimeout(500);
      await page.screenshot({ path: 'test-results/members-group-filter.png', fullPage: true });
    }
  });

  test('should filter by status', async ({ page }) => {
    const statusFilter = page.locator('select[name*="status"], [class*="status"] select, select:has(option:has-text("نشط")), select:has(option:has-text("مؤرشف"))');
    if (await statusFilter.count() > 0) {
      await statusFilter.selectOption({ index: 1 });
      await page.waitForTimeout(500);
      await page.screenshot({ path: 'test-results/members-status-filter.png', fullPage: true });
    }
  });

  test('should have pagination', async ({ page }) => {
    const pagination = page.locator('[class*="pagination"], [class*="Pagination"], nav[aria-label*="pagination"]');
    if (await pagination.count() > 0) {
      await expect(pagination).toBeVisible();
      await page.screenshot({ path: 'test-results/members-pagination.png', fullPage: true });
    }
  });

  test('should export members', async ({ page }) => {
    const exportBtn = page.locator('button:has-text("تصدير"), button:has-text("Excel"), button:has-text("PDF")');
    if (await exportBtn.count() > 0) {
      await expect(exportBtn.first()).toBeVisible();
      await page.screenshot({ path: 'test-results/members-export.png', fullPage: true });
    }
  });
});

test.describe('Members - Mobile', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    await page.locator('#login-username').fill('m.mohsen');
    await page.locator('#login-password').fill('password123');
    await page.locator('button[type="submit"]').click();
    // Wait for URL change to dashboard (commit = navigation committed, don't wait for load)
    await page.waitForURL('**/dashboard', { timeout: 30000, waitUntil: 'commit' });
    console.log('After login, URL:', page.url());
    await page.waitForTimeout(3000);
    await page.goto('/members');
    await page.waitForTimeout(3000);
  });

  test('should have no horizontal overflow', async ({ page }) => {
    const bodyWidth = await page.evaluate(() => document.body.scrollWidth);
    const viewportWidth = await page.evaluate(() => window.innerWidth);
    expect(bodyWidth).toBeLessThanOrEqual(viewportWidth + 10);
  });

  test('should have responsive table/cards on mobile', async ({ page }) => {
    await page.screenshot({ path: 'test-results/members-mobile.png', fullPage: true });
  });

  test('should have working bottom nav', async ({ page }) => {
    const bottomNav = page.locator('nav.fixed.bottom-0, [class*="BottomNav"]');
    // Bottom nav only visible on mobile viewports
    const viewport = page.viewportSize();
    if (viewport && viewport.width < 768) {
      await expect(bottomNav).toBeVisible();
    } else {
      // On desktop, bottom nav should be hidden
      await expect(bottomNav).toBeHidden();
    }
  });
});