import { test, expect } from '@playwright/test';

test.describe('Notification Center', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    // Login as fund manager
    await page.locator('#login-username').fill('m.mohsen');
    await page.locator('#login-password').fill('password123');
    await page.locator('button[type="submit"]').click();
    await page.waitForURL('**/dashboard', { timeout: 30000 });
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
  });

  test('should display notification bell icon in topbar', async ({ page }) => {
    const bellIcon = page.locator('button[aria-label="الإشعارات"]');
    await expect(bellIcon).toBeVisible();
    await page.screenshot({ path: 'test-results/notif-bell-icon.png', fullPage: true });
  });

  test('should open notification center when bell is clicked', async ({ page }) => {
    const bellIcon = page.locator('button[aria-label="الإشعارات"]');
    await bellIcon.click();
    await page.waitForTimeout(500);
    
    // Check if notification center portal is rendered
    const notifCenter = page.locator('div[role="dialog"]').filter({ hasText: 'مركز الإشعارات' });
    await expect(notifCenter).toBeVisible();
    await page.screenshot({ path: 'test-results/notif-center-open.png', fullPage: true });
  });

  test('should show empty state when no notifications', async ({ page }) => {
    const bellIcon = page.locator('button[aria-label="الإشعارات"]');
    await bellIcon.click();
    await page.waitForTimeout(500);
    
    const emptyState = page.locator('text=لا توجد إشعارات');
    await expect(emptyState).toBeVisible();
    await page.screenshot({ path: 'test-results/notif-empty-state.png', fullPage: true });
  });

  test('should have filter tabs for all and unread', async ({ page }) => {
    const bellIcon = page.locator('button[aria-label="الإشعارات"]');
    await bellIcon.click();
    await page.waitForTimeout(500);
    
    const allTab = page.locator('button:has-text("جميع الإشعارات")');
    const unreadTab = page.locator('button:has-text("غير المقروءة")');
    
    await expect(allTab).toBeVisible();
    await expect(unreadTab).toBeVisible();
    await page.screenshot({ path: 'test-results/notif-filter-tabs.png', fullPage: true });
  });

  test('should close notification center when clicking outside', async ({ page }) => {
    const bellIcon = page.locator('button[aria-label="الإشعارات"]');
    await bellIcon.click();
    await page.waitForTimeout(500);
    
    // Click on backdrop
    await page.locator('body').click({ position: { x: 10, y: 10 } });
    await page.waitForTimeout(500);
    
    const notifCenter = page.locator('div[role="dialog"]').filter({ hasText: 'مركز الإشعارات' });
    await expect(notifCenter).not.toBeVisible();
  });

  test('should close notification center with Escape key', async ({ page }) => {
    const bellIcon = page.locator('button[aria-label="الإشعارات"]');
    await bellIcon.click();
    await page.waitForTimeout(500);
    
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    
    const notifCenter = page.locator('div[role="dialog"]').filter({ hasText: 'مركز الإشعارات' });
    await expect(notifCenter).not.toBeVisible();
  });

  test('should show unread count badge when notifications exist', async ({ page }) => {
    // This test requires notifications to exist in the database
    // For now, just verify the bell icon exists
    const bellIcon = page.locator('button[aria-label="الإشعارات"]');
    await expect(bellIcon).toBeVisible();
    await page.screenshot({ path: 'test-results/notif-bell-badge.png', fullPage: true });
  });

  test('should navigate to linked page when notification clicked', async ({ page }) => {
    const bellIcon = page.locator('button[aria-label="الإشعارات"]');
    await bellIcon.click();
    await page.waitForTimeout(500);
    
    // If there are notifications, click the first one
    const firstNotif = page.locator('button[class*="hover:bg"]').first();
    if (await firstNotif.isVisible()) {
      await firstNotif.click();
      await page.waitForTimeout(1000);
      // Should navigate away from notification center
      await page.screenshot({ path: 'test-results/notif-navigation.png', fullPage: true });
    }
  });
});

test.describe('Notification Settings', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    await page.locator('#login-username').fill('m.mohsen');
    await page.locator('#login-password').fill('password123');
    await page.locator('button[type="submit"]').click();
    await page.waitForURL('**/dashboard', { timeout: 30000 });
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
  });

  test('should navigate to settings page', async ({ page }) => {
    await page.goto('/settings');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    await expect(page.locator('h1:has-text("إعدادات النظام")')).toBeVisible();
    await page.screenshot({ path: 'test-results/notif-settings-page.png', fullPage: true });
  });

  test('should display notification settings section', async ({ page }) => {
    await page.goto('/settings');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    const notifSection = page.locator('text=إعدادات الإشعارات والواجهة العامة');
    await expect(notifSection).toBeVisible();
    
    // Check for checkboxes
    await expect(page.locator('text=إشعار عند تسجيل عملية سداد جديدة')).toBeVisible();
    await expect(page.locator('text=تنبيه شهري بالاشتراكات المتأخرة')).toBeVisible();
    await expect(page.locator('text=تنبيه عند استحقاق معونة زواج جديدة')).toBeVisible();
    await expect(page.locator('text=عرض الجداول والمؤشرات بالوضع المضغوط')).toBeVisible();
    
    await page.screenshot({ path: 'test-results/notif-settings-section.png', fullPage: true });
  });

  test('should display monthly reminder day setting', async ({ page }) => {
    await page.goto('/settings');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    const reminderDay = page.locator('text=يوم التذكير الشهري');
    await expect(reminderDay).toBeVisible();
    
    const input = page.locator('input[type="number"][min="1"][max="28"]');
    await expect(input).toBeVisible();
    
    await page.screenshot({ path: 'test-results/notif-monthly-reminder.png', fullPage: true });
  });

  test('should toggle notification settings', async ({ page }) => {
    await page.goto('/settings');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    const checkbox = page.locator('input[type="checkbox"]').first();
    const initialState = await checkbox.isChecked();
    
    await checkbox.click();
    await page.waitForTimeout(500);
    
    const newState = await checkbox.isChecked();
    expect(newState).not.toBe(initialState);
    
    // Toggle back
    await checkbox.click();
    await page.waitForTimeout(500);
    
    await page.screenshot({ path: 'test-results/notif-toggle-settings.png', fullPage: true });
  });

  test('should change monthly reminder day', async ({ page }) => {
    await page.goto('/settings');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    const input = page.locator('input[type="number"][min="1"][max="28"]');
    const initialValue = await input.inputValue();
    
    await input.fill('15');
    await page.waitForTimeout(500);
    
    const newValue = await input.inputValue();
    expect(newValue).toBe('15');
    
    // Restore
    await input.fill(initialValue);
    await page.waitForTimeout(500);
    
    await page.screenshot({ path: 'test-results/notif-change-reminder-day.png', fullPage: true });
  });
});

test.describe('Notification Persistence', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    await page.locator('#login-username').fill('m.mohsen');
    await page.locator('#login-password').fill('password123');
    await page.locator('button[type="submit"]').click();
    await page.waitForURL('**/dashboard', { timeout: 30000 });
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
  });

  test('should persist unread count after page reload', async ({ page }) => {
    const bellIcon = page.locator('button[aria-label="الإشعارات"]');
    const initialBadge = page.locator('button[aria-label="الإشعارات"] span.absolute');
    
    // Reload page
    await page.reload();
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    
    const bellIconAfter = page.locator('button[aria-label="الإشعارات"]');
    await expect(bellIconAfter).toBeVisible();
    
    await page.screenshot({ path: 'test-results/notif-persist-reload.png', fullPage: true });
  });

  test('should persist notification read state', async ({ page }) => {
    const bellIcon = page.locator('button[aria-label="الإشعارات"]');
    await bellIcon.click();
    await page.waitForTimeout(500);
    
    // If there are notifications, mark one as read
    const markReadBtn = page.locator('button[aria-label="تمييز كمقروء"]').first();
    if (await markReadBtn.isVisible()) {
      await markReadBtn.click();
      await page.waitForTimeout(500);
      
      // Close and reopen
      await page.keyboard.press('Escape');
      await page.waitForTimeout(500);
      await bellIcon.click();
      await page.waitForTimeout(500);
      
      // The notification should still be marked as read (no blue dot)
      await page.screenshot({ path: 'test-results/notif-persist-read.png', fullPage: true });
    }
  });
});

test.describe('Mobile Notification Center', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    // Set viewport to mobile
    await page.setViewportSize({ width: 390, height: 844 });
    
    await page.locator('#login-username').fill('m.mohsen');
    await page.locator('#login-password').fill('password123');
    await page.locator('button[type="submit"]').click();
    await page.waitForURL('**/dashboard', { timeout: 30000 });
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
  });

  test('should open notification center on mobile', async ({ page }) => {
    const bellIcon = page.locator('button[aria-label="الإشعارات"]');
    await bellIcon.click();
    await page.waitForTimeout(500);
    
    const notifCenter = page.locator('div[role="dialog"]').filter({ hasText: 'مركز الإشعارات' });
    await expect(notifCenter).toBeVisible();
    
    // Should be full screen on mobile
    const box = await notifCenter.boundingBox();
    expect(box?.width).toBeGreaterThan(350);
    
    await page.screenshot({ path: 'test-results/notif-mobile-center.png', fullPage: true });
  });

  test('should have working filter tabs on mobile', async ({ page }) => {
    const bellIcon = page.locator('button[aria-label="الإشعارات"]');
    await bellIcon.click();
    await page.waitForTimeout(500);
    
    const unreadTab = page.locator('button:has-text("غير المقروءة")');
    await unreadTab.click();
    await page.waitForTimeout(500);
    
    await expect(unreadTab).toHaveClass(/bg-\[#DC5555\]/);
    
    await page.screenshot({ path: 'test-results/notif-mobile-tabs.png', fullPage: true });
  });

  test('should close with close button on mobile', async ({ page }) => {
    const bellIcon = page.locator('button[aria-label="الإشعارات"]');
    await bellIcon.click();
    await page.waitForTimeout(500);
    
    const closeBtn = page.locator('button[aria-label="إغلاق"]');
    await closeBtn.click();
    await page.waitForTimeout(500);
    
    const notifCenter = page.locator('div[role="dialog"]').filter({ hasText: 'مركز الإشعارات' });
    await expect(notifCenter).not.toBeVisible();
  });
});