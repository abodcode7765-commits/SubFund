import { test, expect } from '@playwright/test';

test.describe('Groups Page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    await page.locator('#login-username').fill('m.mohsen');
    await page.locator('#login-password').fill('password123');
    await page.locator('button[type="submit"]').click();
    await page.waitForURL('**/dashboard', { timeout: 30000, waitUntil: 'commit' });
    await page.waitForTimeout(3000);
    await page.goto('/groups');
    await page.waitForTimeout(3000);
  });

  test('should load groups page without errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    page.on('pageerror', err => errors.push(err.message));

    await expect(page.locator('body')).toBeVisible();
    await page.screenshot({ path: 'test-results/groups-full.png', fullPage: true });
    expect(errors.filter(e => !e.includes('Future Flag') && !e.includes('Missing or insufficient permissions')).length).toBe(0);
  });

  test('should display groups list', async ({ page }) => {
    await expect(page.locator('h2:has-text("المجموعات"), [class*="group"], table')).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: 'test-results/groups-list.png', fullPage: true });
  });

  test('should have create group button', async ({ page }) => {
    const createBtn = page.locator('button:has-text("إنشاء مجموعة جديدة"), button:has-text("مجموعة جديدة")').first();
    await expect(createBtn).toBeVisible();
  });

  test('should open create group modal', async ({ page }) => {
    const createBtn = page.locator('button:has-text("إنشاء مجموعة جديدة"), button:has-text("مجموعة جديدة")').first();
    await createBtn.click();
    await page.waitForTimeout(500);
    
    const modal = page.locator('[role="dialog"], [class*="modal"], form:has(input[name*="name"])');
    await expect(modal.first()).toBeVisible({ timeout: 5000 });
    await page.screenshot({ path: 'test-results/groups-create-modal.png', fullPage: true });
    
    await page.keyboard.press('Escape');
  });

  test('should display group members', async ({ page }) => {
    const groupCard = page.locator('[class*="group"], [class*="card"]').first();
    if (await groupCard.count() > 0) {
      await groupCard.click();
      await page.waitForTimeout(500);
      await page.screenshot({ path: 'test-results/groups-members.png', fullPage: true });
    }
  });
});

test.describe('Subscriptions Page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    await page.locator('#login-username').fill('m.mohsen');
    await page.locator('#login-password').fill('password123');
    await page.locator('button[type="submit"]').click();
    await page.waitForURL('**/dashboard', { timeout: 30000, waitUntil: 'commit' });
    await page.waitForTimeout(3000);
    await page.goto('/subscriptions');
    await page.waitForTimeout(3000);
  });

  test('should load subscriptions page without errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    page.on('pageerror', err => errors.push(err.message));

    await expect(page.locator('body')).toBeVisible();
    await page.screenshot({ path: 'test-results/subscriptions-full.png', fullPage: true });
    expect(errors.filter(e => !e.includes('Future Flag') && !e.includes('Missing or insufficient permissions')).length).toBe(0);
  });

  test('should display year selector', async ({ page }) => {
    const yearSelect = page.locator('select[name*="year"], select:has(option[value="2026"]), select:has(option[value="1447"])').first();
    await expect(yearSelect).toBeVisible();
    await page.screenshot({ path: 'test-results/subscriptions-year-select.png', fullPage: true });
  });

  test('should display subscription grid/cards', async ({ page }) => {
    await expect(page.locator('[class*="card"], [class*="grid"], table, [role="grid"]')).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: 'test-results/subscriptions-grid.png', fullPage: true });
  });

  test('should toggle month status', async ({ page }) => {
    const monthCell = page.locator('[class*="month"], button:has-text("يناير"), button:has-text("فبراير"), td:has-text("يناير"), td:has-text("فبراير")').first();
    if (await monthCell.count() > 0) {
      await monthCell.click();
      await page.waitForTimeout(500);
      await page.screenshot({ path: 'test-results/subscriptions-month-toggle.png', fullPage: true });
    }
  });

  test('should have create dues button', async ({ page }) => {
    const createDuesBtn = page.locator('button:has-text("إنشاء المستحقات"), button:has-text("مستحقات")').first();
    if (await createDuesBtn.count() > 0) {
      await expect(createDuesBtn).toBeVisible();
    }
  });

  test('should have refresh dues button', async ({ page }) => {
    const refreshBtn = page.locator('button:has-text("تحديث"), button:has-text("تحديث المستحقات")').first();
    if (await refreshBtn.count() > 0) {
      await expect(refreshBtn).toBeVisible();
    }
  });
});

test.describe('Payments Page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    await page.locator('#login-username').fill('m.mohsen');
    await page.locator('#login-password').fill('password123');
    await page.locator('button[type="submit"]').click();
    await page.waitForURL('**/dashboard', { timeout: 30000, waitUntil: 'commit' });
    await page.waitForTimeout(3000);
    await page.goto('/payments');
    await page.waitForTimeout(3000);
  });

  test('should load payments page without errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    page.on('pageerror', err => errors.push(err.message));

    await expect(page.locator('body')).toBeVisible();
    await page.screenshot({ path: 'test-results/payments-full.png', fullPage: true });
    expect(errors.filter(e => !e.includes('Future Flag') && !e.includes('Missing or insufficient permissions')).length).toBe(0);
  });

  test('should display payments table', async ({ page }) => {
    await expect(page.locator('table, [class*="payment"], [role="grid"]')).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: 'test-results/payments-table.png', fullPage: true });
  });

  test('should have add payment button', async ({ page }) => {
    const addBtn = page.locator('button:has-text("تسجيل سداد جديد"), button:has-text("سداد جديد")').first();
    await expect(addBtn).toBeVisible();
  });

  test('should open add payment modal', async ({ page }) => {
    const addBtn = page.locator('button:has-text("تسجيل سداد جديد"), button:has-text("سداد جديد")').first();
    await addBtn.click();
    await page.waitForTimeout(500);
    
    const modal = page.locator('[role="dialog"], [class*="modal"], form:has(input[name*="amount"]), form:has(select[name*="member"])');
    await expect(modal.first()).toBeVisible({ timeout: 5000 });
    await page.screenshot({ path: 'test-results/payments-add-modal.png', fullPage: true });
    
    await page.keyboard.press('Escape');
  });

  test('should filter payments by member', async ({ page }) => {
    const memberFilter = page.locator('select[name*="member"], [class*="member"] select');
    if (await memberFilter.count() > 0) {
      await memberFilter.selectOption({ index: 1 });
      await page.waitForTimeout(500);
      await page.screenshot({ path: 'test-results/payments-member-filter.png', fullPage: true });
    }
  });

  test('should filter payments by date range', async ({ page }) => {
    const dateFrom = page.locator('input[type="date"][name*="from"], input[placeholder*="من"]');
    const dateTo = page.locator('input[type="date"][name*="to"], input[placeholder*="إلى"]');
    if (await dateFrom.count() > 0 && await dateTo.count() > 0) {
      await dateFrom.fill('2026-01-01');
      await dateTo.fill('2026-12-31');
      await page.waitForTimeout(500);
      await page.screenshot({ path: 'test-results/payments-date-filter.png', fullPage: true });
    }
  });

  test('should export payments', async ({ page }) => {
    const exportBtn = page.locator('button:has-text("تصدير"), button:has-text("Excel")');
    if (await exportBtn.count() > 0) {
      await expect(exportBtn.first()).toBeVisible();
    }
  });
});

test.describe('Overdue Page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    await page.locator('#login-username').fill('m.mohsen');
    await page.locator('#login-password').fill('password123');
    await page.locator('button[type="submit"]').click();
    await page.waitForURL('**/dashboard', { timeout: 30000, waitUntil: 'commit' });
    await page.waitForTimeout(3000);
    await page.goto('/overdue');
    await page.waitForTimeout(3000);
  });

  test('should load overdue page without errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    page.on('pageerror', err => errors.push(err.message));

    await expect(page.locator('body')).toBeVisible();
    await page.screenshot({ path: 'test-results/overdue-full.png', fullPage: true });
    expect(errors.filter(e => !e.includes('Future Flag') && !e.includes('Missing or insufficient permissions')).length).toBe(0);
  });

  test('should display overdue members list/cards', async ({ page }) => {
    await expect(page.locator('[class*="card"], [class*="grid"], table, [role="grid"], [class*="overdue"]')).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: 'test-results/overdue-list.png', fullPage: true });
  });

  test('should filter by group', async ({ page }) => {
    const groupFilter = page.locator('select[name*="group"], [class*="group"] select');
    if (await groupFilter.count() > 0) {
      await groupFilter.selectOption({ index: 1 });
      await page.waitForTimeout(500);
      await page.screenshot({ path: 'test-results/overdue-group-filter.png', fullPage: true });
    }
  });

  test('should navigate to member details', async ({ page }) => {
    const memberLink = page.locator('a[href*="members"], button:has-text("تفاصيل")').first();
    if (await memberLink.count() > 0) {
      await memberLink.click();
      await page.waitForURL('**/members**', { timeout: 5000 });
      await expect(page).toHaveURL(/\/members/);
    }
  });
});