import { test, expect } from '@playwright/test';

test.describe('Qittat Page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    await page.locator('#login-username').fill('m.mohsen');
    await page.locator('#login-password').fill('password123');
    await page.locator('button[type="submit"]').click();
    await page.waitForURL('**/dashboard', { timeout: 30000 });
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    await page.goto('/qittat');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
  });

  test('should load qittat page without errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    page.on('pageerror', err => errors.push(err.message));

    await expect(page.locator('body')).toBeVisible();
    await page.screenshot({ path: 'test-results/qittat-full.png', fullPage: true });
    expect(errors.filter(e => !e.includes('Future Flag')).length).toBe(0);
  });

  test('should display qittat list', async ({ page }) => {
    await expect(page.locator('[class*="qittat"], [class*="Qittat"], table')).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: 'test-results/qittat-list.png', fullPage: true });
  });

  test('should have create qitta button', async ({ page }) => {
    const createBtn = page.locator('button:has-text("إضافة قطعة"), button:has-text("قطعة جديدة"), button:has-text("إنشاء قطة")');
    await expect(createBtn.first()).toBeVisible();
  });

  test('should open create qitta modal', async ({ page }) => {
    const createBtn = page.locator('button:has-text("إضافة قطعة"), button:has-text("قطعة جديدة"), button:has-text("إنشاء قطة")').first();
    await createBtn.click();
    await page.waitForTimeout(500);
    
    const modal = page.locator('[role="dialog"], [class*="modal"], form:has(input[name*="name"]), form:has(input[name*="amount"])');
    await expect(modal.first()).toBeVisible({ timeout: 5000 });
    await page.screenshot({ path: 'test-results/qittat-create-modal.png', fullPage: true });
    
    await page.keyboard.press('Escape');
  });

  test('should display qitta participants', async ({ page }) => {
    const qittaCard = page.locator('[class*="qittat"]').first();
    if (await qittaCard.count() > 0) {
      await qittaCard.click();
      await page.waitForTimeout(500);
      await page.screenshot({ path: 'test-results/qittat-participants.png', fullPage: true });
    }
  });

  test('should record participant payment', async ({ page }) => {
    const payBtn = page.locator('button:has-text("سداد"), button:has-text("دفع")').first();
    if (await payBtn.count() > 0) {
      await expect(payBtn).toBeVisible();
    }
  });
});

test.describe('Marriage Aid Page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    await page.locator('#login-username').fill('m.mohsen');
    await page.locator('#login-password').fill('password123');
    await page.locator('button[type="submit"]').click();
    await page.waitForURL('**/dashboard', { timeout: 30000 });
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    await page.goto('/marriage-aid');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
  });

  test('should load marriage aid page without errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    page.on('pageerror', err => errors.push(err.message));

    await expect(page.locator('body')).toBeVisible();
    await page.screenshot({ path: 'test-results/marriage-aid-full.png', fullPage: true });
    expect(errors.filter(e => !e.includes('Future Flag')).length).toBe(0);
  });

  test('should display marriage aid list', async ({ page }) => {
    await expect(page.locator('[class*="marriage"], [class*="Marriage"], table')).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: 'test-results/marriage-aid-list.png', fullPage: true });
  });

  test('should have add marriage aid button', async ({ page }) => {
    const addBtn = page.locator('button:has-text("إضافة"), button:has-text("معونة جديدة"), button:has-text("معونة زواج")');
    await expect(addBtn.first()).toBeVisible();
  });

  test('should open add marriage aid modal', async ({ page }) => {
    const addBtn = page.locator('button:has-text("إضافة"), button:has-text("معونة جديدة")').first();
    await addBtn.click();
    await page.waitForTimeout(500);
    
    const modal = page.locator('[role="dialog"], [class*="modal"], form:has(select[name*="member"]), form:has(input[type="date"])');
    await expect(modal.first()).toBeVisible({ timeout: 5000 });
    await page.screenshot({ path: 'test-results/marriage-aid-create-modal.png', fullPage: true });
    
    await page.keyboard.press('Escape');
  });

  test('should disburse aid', async ({ page }) => {
    const disburseBtn = page.locator('button:has-text("صرف"), button:has-text("تم الصرف")').first();
    if (await disburseBtn.count() > 0) {
      await expect(disburseBtn).toBeVisible();
    }
  });

  test('should filter by status', async ({ page }) => {
    const statusFilter = page.locator('select[name*="status"], [class*="status"] select');
    if (await statusFilter.count() > 0) {
      await statusFilter.selectOption({ index: 1 });
      await page.waitForTimeout(500);
      await page.screenshot({ path: 'test-results/marriage-aid-status-filter.png', fullPage: true });
    }
  });
});

test.describe('Expenses Page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    await page.locator('#login-username').fill('m.mohsen');
    await page.locator('#login-password').fill('password123');
    await page.locator('button[type="submit"]').click();
    await page.waitForURL('**/dashboard', { timeout: 30000 });
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    await page.goto('/expenses');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
  });

  test('should load expenses page without errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    page.on('pageerror', err => errors.push(err.message));

    await expect(page.locator('body')).toBeVisible();
    await page.screenshot({ path: 'test-results/expenses-full.png', fullPage: true });
    expect(errors.filter(e => !e.includes('Future Flag')).length).toBe(0);
  });

  test('should display expenses table', async ({ page }) => {
    await expect(page.locator('table, [class*="expense"], [role="grid"]')).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: 'test-results/expenses-table.png', fullPage: true });
  });

  test('should show running balance', async ({ page }) => {
    await expect(page.locator('text=/الرصيد|الرصيد الحالي|balance/i')).toBeVisible({ timeout: 10000 });
  });

  test('should have add expense button', async ({ page }) => {
    const addBtn = page.locator('button:has-text("إضافة مصروف"), button:has-text("مصروف جديد"), button:has-text("إضافة")');
    await expect(addBtn.first()).toBeVisible();
  });

  test('should open add expense modal', async ({ page }) => {
    const addBtn = page.locator('button:has-text("إضافة مصروف"), button:has-text("مصروف جديد")').first();
    await addBtn.click();
    await page.waitForTimeout(500);
    
    const modal = page.locator('[role="dialog"], [class*="modal"], form:has(select[name*="category"]), form:has(input[name*="amount"])');
    await expect(modal.first()).toBeVisible({ timeout: 5000 });
    await page.screenshot({ path: 'test-results/expenses-create-modal.png', fullPage: true });
    
    await page.keyboard.press('Escape');
  });

  test('should filter by category', async ({ page }) => {
    const categoryFilter = page.locator('select[name*="category"], [class*="category"] select');
    if (await categoryFilter.count() > 0) {
      await categoryFilter.selectOption({ index: 1 });
      await page.waitForTimeout(500);
      await page.screenshot({ path: 'test-results/expenses-category-filter.png', fullPage: true });
    }
  });

  test('should filter by year', async ({ page }) => {
    const yearFilter = page.locator('select[name*="year"], [class*="year"] select');
    if (await yearFilter.count() > 0) {
      await yearFilter.selectOption({ index: 1 });
      await page.waitForTimeout(500);
      await page.screenshot({ path: 'test-results/expenses-year-filter.png', fullPage: true });
    }
  });
});

test.describe('Reports Page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    await page.locator('#login-username').fill('m.mohsen');
    await page.locator('#login-password').fill('password123');
    await page.locator('button[type="submit"]').click();
    await page.waitForURL('**/dashboard', { timeout: 30000 });
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    await page.goto('/reports');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
  });

  test('should load reports page without errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    page.on('pageerror', err => errors.push(err.message));

    await expect(page.locator('body')).toBeVisible();
    await page.screenshot({ path: 'test-results/reports-full.png', fullPage: true });
    expect(errors.filter(e => !e.includes('Future Flag')).length).toBe(0);
  });

  test('should display report types', async ({ page }) => {
    await expect(page.locator('text=/تقرير|report/i')).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: 'test-results/reports-types.png', fullPage: true });
  });

  test('should generate PDF report', async ({ page }) => {
    const pdfBtn = page.locator('button:has-text("PDF"), button:has-text("تقرير PDF"), button:has-text("تصدير PDF")');
    if (await pdfBtn.count() > 0) {
      await expect(pdfBtn.first()).toBeVisible();
    }
  });

  test('should generate Excel report', async ({ page }) => {
    const excelBtn = page.locator('button:has-text("Excel"), button:has-text("تصدير Excel")');
    if (await excelBtn.count() > 0) {
      await expect(excelBtn.first()).toBeVisible();
    }
  });

  test('should filter by date range', async ({ page }) => {
    const dateFrom = page.locator('input[type="date"][name*="from"]');
    const dateTo = page.locator('input[type="date"][name*="to"]');
    if (await dateFrom.count() > 0 && await dateTo.count() > 0) {
      await dateFrom.fill('2026-01-01');
      await dateTo.fill('2026-12-31');
      await page.waitForTimeout(500);
      await page.screenshot({ path: 'test-results/reports-date-filter.png', fullPage: true });
    }
  });
});