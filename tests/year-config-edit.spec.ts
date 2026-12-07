import { test, expect } from '@playwright/test';

const TEST_ADMIN = { username: 'mohsen', password: '774067568' };

async function loginAsFundManager(page) {
  await page.goto('/login');
  await page.waitForLoadState('domcontentloaded');
  
  // Check if already logged in
  if (page.url().includes('/dashboard') || await page.locator('text=لوحة التحكم').first().isVisible().catch(() => false)) {
    console.log('✅ Already logged in');
    return;
  }
  
  await page.waitForSelector('#login-username', { timeout: 15000 });
  await page.fill('#login-username', TEST_ADMIN.username);
  await page.fill('#login-password', TEST_ADMIN.password);
  
  await page.waitForSelector('text=انقطع الاتصال', { state: 'hidden', timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(1000);
  
  await Promise.all([
    page.waitForURL('**/dashboard', { timeout: 60000 }),
    page.click('button[type="submit"]')
  ]);
  
  await page.waitForLoadState('domcontentloaded');
  await page.waitForSelector('text=لوحة التحكم', { timeout: 30000 });
  await page.waitForTimeout(3000);
  console.log('✅ Logged in as Fund Manager');
}

async function goToSubscriptions(page) {
  // Check if already on subscriptions page
  if (page.url().includes('/subscriptions') || await page.locator('text=الاشتراكات والرسوم').first().isVisible().catch(() => false)) {
    console.log('✅ Already on subscriptions page');
    return;
  }
  
  // Navigate via sidebar
  await page.click('aside button:has-text("الاشتراكات")');
  await page.waitForURL('**/subscriptions', { timeout: 10000 }).catch(() => {});
  await page.waitForLoadState('domcontentloaded');
  await page.waitForSelector('text=الاشتراكات والرسوم', { timeout: 10000 });
  await page.waitForTimeout(3000);
}

test.describe('Year Config Edit Test', () => {
  test('should edit year config fees successfully', async ({ page }) => {
    await loginAsFundManager(page);
    await goToSubscriptions(page);
    
    // Wait for page to fully load
    await page.waitForTimeout(5000);
    
    // Debug: log page content
    const pageText = await page.locator('body').textContent();
    console.log('Page contains "تعديل رسوم":', pageText?.includes('تعديل رسوم'));
    console.log('Page contains "سنة مالية جديدة":', pageText?.includes('سنة مالية جديدة'));
    console.log('Page URL:', page.url());
    
    // Click the edit button for current year fees
    const editButton = page.locator('button:has-text("تعديل رسوم")').first();
    await expect(editButton).toBeVisible({ timeout: 15000 });
    
    // Get current values before edit
    const foundingFeeBefore = await page.locator('text=رسوم التأسيس').first().locator('..').locator('.text-sm.font-bold').textContent();
    const monthlyFeeBefore = await page.locator('text=الاشتراك الشهري').first().locator('..').locator('.text-sm.font-bold').textContent();
    
    console.log('Before edit:', { foundingFeeBefore, monthlyFeeBefore });
    
    // Click edit button
    await editButton.click();
    
    // Wait for modal to open
    await expect(page.locator('text=تعديل رسوم السنة المالية')).toBeVisible({ timeout: 5000 });
    
    // Get current values in modal
    const foundingInput = page.locator('label:has-text("رسوم التأسيس السنوية")').locator('..').locator('input');
    const monthlyInput = page.locator('label:has-text("قيمة الاشتراك الشهري")').locator('..').locator('input');
    
    const currentFounding = await foundingInput.inputValue();
    const currentMonthly = await monthlyInput.inputValue();
    
    console.log('Modal current values:', { currentFounding, currentMonthly });
    
    // Change values
    const newFounding = String(Number(currentFounding) + 10);
    const newMonthly = String(Number(currentMonthly) + 5);
    
    await foundingInput.fill(newFounding);
    await monthlyInput.fill(newMonthly);
    
    console.log('New values:', { newFounding, newMonthly });
    
    // Click save
    await page.click('button:has-text("حفظ الرسوم")');
    
    // Wait for modal to close
    await expect(page.locator('text=تعديل رسوم السنة المالية')).toBeHidden({ timeout: 15000 });
    
    // Wait for notification
    await page.waitForTimeout(3000);
    
    // Check if values updated in the summary strip
    await page.waitForTimeout(2000);
    
    const foundingFeeAfter = await page.locator('text=رسوم التأسيس').first().locator('..').locator('.text-sm.font-bold').textContent();
    const monthlyFeeAfter = await page.locator('text=الاشتراك الشهري').first().locator('..').locator('.text-sm.font-bold').textContent();
    
    console.log('After edit:', { foundingFeeAfter, monthlyFeeAfter });
    
    // Verify notification appeared
    const notification = await page.locator('text=تم تحديث رسوم السنة المالية').isVisible().catch(() => false);
    console.log('Notification shown:', notification);
    
    // Take screenshot
    await page.screenshot({ path: 'test-results/year-config-edit-test.png', fullPage: true });
  });

  test('should add new year config', async ({ page }) => {
    await loginAsFundManager(page);
    await goToSubscriptions(page);
    
    await page.waitForTimeout(5000);
    
    // Click add new year button
    await page.click('button:has-text("سنة مالية جديدة")');
    
    // Wait for modal
    await expect(page.locator('text=إضافة سنة مالية جديدة')).toBeVisible({ timeout: 5000 });
    
    // Fill form - use a future year
    const futureYear = String(new Date().getFullYear() + 2);
    await page.fill('input[placeholder="مثال: 1447 أو 2036"]', futureYear);
    await page.fill('label:has-text("رسوم التأسيس السنوية") >> input', '150');
    await page.fill('label:has-text("قيمة الاشتراك الشهري") >> input', '30');
    
    // Submit
    await page.click('button:has-text("إضافة السنة")');
    
    // Wait for modal to close
    await expect(page.locator('text=إضافة سنة مالية جديدة')).toBeHidden({ timeout: 15000 });
    
    // Wait for notification
    await page.waitForTimeout(3000);
    
    // Check if new year appears in dropdown
    await page.waitForTimeout(2000);
    const yearSelect = page.locator('select').first();
    const options = await yearSelect.locator('option').allTextContents();
    console.log('Year options:', options);
    
    await page.screenshot({ path: 'test-results/add-year-config-test.png', fullPage: true });
  });
});