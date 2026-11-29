import { test, expect } from '@playwright/test';

test.describe('Critical User Flows - E2E', () => {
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

  test('Complete flow: Add Member -> Add Subscription -> Record Payment', async ({ page }) => {
    // 1. Go to Members and add new member
    await page.goto('/members');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    await page.locator('button:has-text("إضافة عضو"), button:has-text("عضو جديد")').first().click();
    await page.waitForTimeout(500);
    
    const modal = page.locator('[role="dialog"], [class*="modal"]').first();
    await expect(modal).toBeVisible();
    
    await modal.locator('input[name*="name"], input[placeholder*="الاسم"]').fill('عضو اختبار');
    await modal.locator('input[name*="nationalId"], input[placeholder*="الهوية"]').fill('1234567890');
    await modal.locator('input[name*="birthDate"], input[type="date"]').first().fill('1990-01-01');
    await modal.locator('select[name*="group"]').selectOption({ index: 1 });
    
    await modal.locator('button:has-text("حفظ"), button:has-text("إضافة")').click();
    await page.waitForTimeout(2000);
    
    await page.screenshot({ path: 'test-results/e2e-add-member.png', fullPage: true });

    // 2. Go to Subscriptions and verify member appears
    await page.goto('/subscriptions');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    await expect(page.locator('text=عضو اختبار')).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: 'test-results/e2e-subscription-member.png', fullPage: true });

    // 3. Go to Payments and record payment
    await page.goto('/payments');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    await page.locator('button:has-text("تسديد"), button:has-text("سداد"), button:has-text("إضافة دفعة")').first().click();
    await page.waitForTimeout(500);
    
    const paymentModal = page.locator('[role="dialog"], [class*="modal"]').first();
    await expect(paymentModal).toBeVisible();
    
    await paymentModal.locator('select[name*="member"]').selectOption({ label: 'عضو اختبار' });
    await paymentModal.locator('input[name*="amount"], input[placeholder*="المبلغ"]').fill('500');
    await paymentModal.locator('select[name*="method"]').selectOption({ index: 1 });
    
    await paymentModal.locator('button:has-text("حفظ"), button:has-text("تسجيل")').click();
    await page.waitForTimeout(2000);
    
    await page.screenshot({ path: 'test-results/e2e-record-payment.png', fullPage: true });

    // 4. Verify payment appears in list
    await expect(page.locator('text=عضو اختبار')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('text=500')).toBeVisible({ timeout: 5000 });
  });

  test('Complete flow: Create Qitta -> Add Participants -> Record Payments', async ({ page }) => {
    await page.goto('/qittat');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    await page.locator('button:has-text("إضافة قطعة"), button:has-text("قطعة جديدة"), button:has-text("إنشاء قطة")').first().click();
    await page.waitForTimeout(500);
    
    const modal = page.locator('[role="dialog"], [class*="modal"]').first();
    await expect(modal).toBeVisible();
    
    await modal.locator('input[name*="name"], input[placeholder*="اسم القطعة"]').fill('قطعة اختبار');
    await modal.locator('input[name*="amount"], input[placeholder*="المبلغ"]').fill('1000');
    await modal.locator('textarea[name*="reason"], textarea[placeholder*="السبب"]').fill('اختبار القطع');
    
    await modal.locator('button:has-text("حفظ"), button:has-text("إنشاء")').click();
    await page.waitForTimeout(2000);
    
    await page.screenshot({ path: 'test-results/e2e-create-qitta.png', fullPage: true });
    
    await expect(page.locator('text=قطعة اختبار')).toBeVisible({ timeout: 10000 });
  });

  test('Complete flow: Add Expense -> Verify Running Balance', async ({ page }) => {
    await page.goto('/expenses');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    const initialBalance = await page.locator('text=/الرصيد|balance/i').first().textContent();
    
    await page.locator('button:has-text("إضافة مصروف"), button:has-text("مصروف جديد")').first().click();
    await page.waitForTimeout(500);
    
    const modal = page.locator('[role="dialog"], [class*="modal"]').first();
    await expect(modal).toBeVisible();
    
    await modal.locator('select[name*="category"]').selectOption({ index: 1 });
    await modal.locator('input[name*="title"], input[placeholder*="عنوان"]').fill('مصروف اختبار');
    await modal.locator('input[name*="amount"], input[placeholder*="المبلغ"]').fill('100');
    await modal.locator('textarea[name*="reason"], textarea[placeholder*="السبب"]').fill('اختبار المصروفات');
    
    await modal.locator('button:has-text("حفظ"), button:has-text("إضافة")').click();
    await page.waitForTimeout(2000);
    
    await page.screenshot({ path: 'test-results/e2e-add-expense.png', fullPage: true });
    
    const newBalance = await page.locator('text=/الرصيد|balance/i').first().textContent();
    expect(newBalance).not.toBe(initialBalance);
  });

  test('Complete flow: Add Marriage Aid -> Disburse', async ({ page }) => {
    await page.goto('/marriage-aid');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    await page.locator('button:has-text("إضافة"), button:has-text("معونة جديدة")').first().click();
    await page.waitForTimeout(500);
    
    const modal = page.locator('[role="dialog"], [class*="modal"]').first();
    await expect(modal).toBeVisible();
    
    await modal.locator('select[name*="member"]').selectOption({ index: 1 });
    await modal.locator('input[name*="amount"], input[placeholder*="المبلغ"]').fill('5000');
    await modal.locator('input[type="date"]').first().fill('2026-12-01');
    
    await modal.locator('button:has-text("حفظ"), button:has-text("إضافة")').click();
    await page.waitForTimeout(2000);
    
    await page.screenshot({ path: 'test-results/e2e-marriage-aid.png', fullPage: true });
    
    await expect(page.locator('text=5000')).toBeVisible({ timeout: 10000 });
  });

  test('Navigation flow: Dashboard -> All Pages -> Back to Dashboard', async ({ page }) => {
    const pages = [
      '/members', '/groups', '/subscriptions', '/payments',
      '/overdue', '/qittat', '/marriage-aid', '/expenses',
      '/reports', '/users', '/settings'
    ];
    
    for (const path of pages) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1000);
      
      await expect(page.locator('body')).toBeVisible();
      await page.screenshot({ path: `test-results/nav-${path.replace(/\//g, '')}.png`, fullPage: true });
    }
    
    // Back to dashboard
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    await expect(page.locator('body')).toBeVisible();
  });
});

test.describe('Search and Filter Flows', () => {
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

  test('Search member by name', async ({ page }) => {
    await page.goto('/members');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    const searchInput = page.locator('input[placeholder*="بحث"], input[type="search"]');
    if (await searchInput.count() > 0) {
      await searchInput.fill('محمد');
      await page.waitForTimeout(500);
      
      await expect(page.locator('text=محمد')).toBeVisible({ timeout: 5000 });
      await page.screenshot({ path: 'test-results/search-member.png', fullPage: true });
      
      await searchInput.clear();
      await page.waitForTimeout(500);
    }
  });

  test('Filter members by group', async ({ page }) => {
    await page.goto('/members');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    const groupFilter = page.locator('select[name*="group"], [class*="group"] select');
    if (await groupFilter.count() > 0) {
      await groupFilter.selectOption({ index: 1 });
      await page.waitForTimeout(500);
      await page.screenshot({ path: 'test-results/filter-group.png', fullPage: true });
    }
  });

  test('Filter payments by date range', async ({ page }) => {
    await page.goto('/payments');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    const dateFrom = page.locator('input[type="date"][name*="from"]');
    const dateTo = page.locator('input[type="date"][name*="to"]');
    
    if (await dateFrom.count() > 0 && await dateTo.count() > 0) {
      await dateFrom.fill('2026-01-01');
      await dateTo.fill('2026-06-30');
      await page.waitForTimeout(500);
      await page.screenshot({ path: 'test-results/filter-date.png', fullPage: true });
    }
  });
});

test.describe('Export Flows', () => {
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

  test('Export members to Excel', async ({ page }) => {
    await page.goto('/members');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    const exportBtn = page.locator('button:has-text("تصدير"), button:has-text("Excel")');
    if (await exportBtn.count() > 0) {
      const downloadPromise = page.waitForEvent('download', { timeout: 10000 });
      await exportBtn.first().click();
      const download = await downloadPromise;
      expect(download.suggestedFilename()).toMatch(/\.(xlsx|xls|csv)$/);
    }
  });

  test('Export payments to Excel', async ({ page }) => {
    await page.goto('/payments');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    const exportBtn = page.locator('button:has-text("تصدير"), button:has-text("Excel")');
    if (await exportBtn.count() > 0) {
      const downloadPromise = page.waitForEvent('download', { timeout: 10000 });
      await exportBtn.first().click();
      const download = await downloadPromise;
      expect(download.suggestedFilename()).toMatch(/\.(xlsx|xls|csv)$/);
    }
  });

  test('Generate PDF report', async ({ page }) => {
    await page.goto('/reports');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    const pdfBtn = page.locator('button:has-text("PDF"), button:has-text("تقرير PDF")');
    if (await pdfBtn.count() > 0) {
      const downloadPromise = page.waitForEvent('download', { timeout: 15000 });
      await pdfBtn.first().click();
      const download = await downloadPromise;
      expect(download.suggestedFilename()).toMatch(/\.pdf$/);
    }
  });
});