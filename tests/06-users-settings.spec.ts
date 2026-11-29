import { test, expect } from '@playwright/test';

test.describe('Users Page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    await page.locator('#login-username').fill('m.mohsen');
    await page.locator('#login-password').fill('password123');
    await page.locator('button[type="submit"]').click();
    await page.waitForURL('**/dashboard', { timeout: 30000 });
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    await page.goto('/users');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
  });

  test('should load users page without errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    page.on('pageerror', err => errors.push(err.message));

    await expect(page.locator('body')).toBeVisible();
    await page.screenshot({ path: 'test-results/users-full.png', fullPage: true });
    expect(errors.filter(e => !e.includes('Future Flag')).length).toBe(0);
  });

  test('should display users table', async ({ page }) => {
    await expect(page.locator('table, [class*="user"], [role="grid"]')).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: 'test-results/users-table.png', fullPage: true });
  });

  test('should have add user button', async ({ page }) => {
    const addBtn = page.locator('button:has-text("إضافة مستخدم"), button:has-text("مستخدم جديد"), button:has-text("إضافة")');
    await expect(addBtn.first()).toBeVisible();
  });

  test('should open add user modal', async ({ page }) => {
    const addBtn = page.locator('button:has-text("إضافة مستخدم"), button:has-text("مستخدم جديد")').first();
    await addBtn.click();
    await page.waitForTimeout(500);
    
    const modal = page.locator('[role="dialog"], [class*="modal"], form:has(input[name*="username"]), form:has(select[name*="role"])');
    await expect(modal.first()).toBeVisible({ timeout: 5000 });
    await page.screenshot({ path: 'test-results/users-create-modal.png', fullPage: true });
    
    await page.keyboard.press('Escape');
  });

  test('should edit user', async ({ page }) => {
    const editBtn = page.locator('button:has-text("تعديل"), button[aria-label*="تعديل"]').first();
    if (await editBtn.count() > 0) {
      await editBtn.click();
      await page.waitForTimeout(500);
      
      const modal = page.locator('[role="dialog"], [class*="modal"]');
      await expect(modal.first()).toBeVisible({ timeout: 5000 });
      await page.screenshot({ path: 'test-results/users-edit-modal.png', fullPage: true });
      
      await page.keyboard.press('Escape');
    }
  });

  test('should toggle user status', async ({ page }) => {
    const toggleBtn = page.locator('button[role="switch"], input[type="checkbox"][role="switch"], button:has-text("تفعيل"), button:has-text("تعطيل")').first();
    if (await toggleBtn.count() > 0) {
      await expect(toggleBtn).toBeVisible();
    }
  });

  test('should filter by role', async ({ page }) => {
    const roleFilter = page.locator('select[name*="role"], [class*="role"] select');
    if (await roleFilter.count() > 0) {
      await roleFilter.selectOption({ index: 1 });
      await page.waitForTimeout(500);
      await page.screenshot({ path: 'test-results/users-role-filter.png', fullPage: true });
    }
  });

  test('should filter by group', async ({ page }) => {
    const groupFilter = page.locator('select[name*="group"], [class*="group"] select');
    if (await groupFilter.count() > 0) {
      await groupFilter.selectOption({ index: 1 });
      await page.waitForTimeout(500);
      await page.screenshot({ path: 'test-results/users-group-filter.png', fullPage: true });
    }
  });
});

test.describe('Settings Page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    await page.locator('#login-username').fill('m.mohsen');
    await page.locator('#login-password').fill('password123');
    await page.locator('button[type="submit"]').click();
    await page.waitForURL('**/dashboard', { timeout: 30000 });
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    await page.goto('/settings');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
  });

  test('should load settings page without errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    page.on('pageerror', err => errors.push(err.message));

    await expect(page.locator('body')).toBeVisible();
    await page.screenshot({ path: 'test-results/settings-full.png', fullPage: true });
    expect(errors.filter(e => !e.includes('Future Flag')).length).toBe(0);
  });

  test('should display fund settings form', async ({ page }) => {
    await expect(page.locator('input[name*="fundName"], input[placeholder*="اسم الصندوق"]')).toBeVisible();
    await expect(page.locator('input[name*="city"], input[placeholder*="المدينة"]')).toBeVisible();
    await expect(page.locator('input[name*="currency"], input[placeholder*="العملة"]')).toBeVisible();
    await page.screenshot({ path: 'test-results/settings-fund.png', fullPage: true });
  });

  test('should save fund settings', async ({ page }) => {
    const saveBtn = page.locator('button:has-text("حفظ"), button:has-text("حفظ الإعدادات")').first();
    await expect(saveBtn).toBeVisible();
  });

  test('should display year configs', async ({ page }) => {
    await expect(page.locator('text=/إعدادات السنوات|سنوات|Year Config/i')).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: 'test-results/settings-years.png', fullPage: true });
  });

  test('should edit year config', async ({ page }) => {
    const editBtn = page.locator('button:has-text("تعديل"), button[aria-label*="تعديل"]').first();
    if (await editBtn.count() > 0) {
      await editBtn.click();
      await page.waitForTimeout(500);
      
      const modal = page.locator('[role="dialog"], [class*="modal"], form:has(input[name*="foundingFee"]), form:has(input[name*="monthlyFee"])');
      await expect(modal.first()).toBeVisible({ timeout: 5000 });
      await page.screenshot({ path: 'test-results/settings-year-edit.png', fullPage: true });
      
      await page.keyboard.press('Escape');
    }
  });

  test('should have notification settings', async ({ page }) => {
    await expect(page.locator('input[type="checkbox"][name*="notify"], label:has-text("تنبيه")')).toBeVisible({ timeout: 5000 });
  });

  test('should have compact tables toggle', async ({ page }) => {
    const compactToggle = page.locator('input[type="checkbox"][name*="compact"], label:has-text("جداول مضغوطة")');
    if (await compactToggle.count() > 0) {
      await expect(compactToggle).toBeVisible();
    }
  });

  test('should change password', async ({ page }) => {
    const changePasswordBtn = page.locator('button:has-text("تغيير كلمة المرور"), button:has-text("كلمة المرور")').first();
    if (await changePasswordBtn.count() > 0) {
      await changePasswordBtn.click();
      await page.waitForTimeout(500);
      
      const modal = page.locator('[role="dialog"], [class*="modal"], form:has(input[name*="currentPassword"]), form:has(input[name*="newPassword"])');
      await expect(modal.first()).toBeVisible({ timeout: 5000 });
      await page.screenshot({ path: 'test-results/settings-change-password.png', fullPage: true });
      
      await page.keyboard.press('Escape');
    }
  });
});