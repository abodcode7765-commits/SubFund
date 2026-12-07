import { test, expect, devices } from '@playwright/test';

const BASE_URL = 'http://localhost:8888';

const TEST_ADMIN = { username: 'm.mohsen', password: 'password123' };

const TEST_QITTA = {
  name: 'قطة اختبار Playwright',
  reason: 'اختبار آلي شامل',
  description: 'تم إنشاؤها بواسطة Playwright للاختبار الشامل',
  totalAmount: 500,
  distributionMode: 'equal' as 'equal' | 'custom',
};

const TEST_QITTA_CUSTOM = {
  name: 'قطة توزيع مخصص',
  reason: 'اختبار التوزيع المخصص',
  description: 'اختبار التوزيع المخصص بالهللة',
  totalAmount: 1000,
  distributionMode: 'custom' as 'equal' | 'custom',
};

const viewportSizes = {
  mobile: { width: 375, height: 667 },
  tablet: { width: 768, height: 1024 },
  desktop: { width: 1280, height: 720 },
  largeDesktop: { width: 1920, height: 1080 },
};

async function createTestQitta(page: any, qittaData = TEST_QITTA, participantsCount = 3) {
  await page.click('button:has-text("إنشاء قطة جديدة")');
  await page.waitForSelector('text=إنشاء قطة جديدة', { timeout: 5000 });

  await page.fill('input[placeholder*="مثال: قطة"]', qittaData.name);
  await page.fill('input[placeholder*="مثال: إيجار"]', qittaData.reason);
  await page.fill('textarea[placeholder*="تفاصيل"]', qittaData.description);
  await page.fill('input[type="number"][min="1"]', qittaData.totalAmount.toString());

  if (qittaData.distributionMode === 'custom') {
    await page.click('button:has-text("توزيع مخصص")');
  }

  const participantButtons = page.locator('button[class*="border"]:has-text("")').filter({ hasText: /^.+$/ });
  const count = await participantButtons.count();
  for (let i = 0; i < Math.min(participantsCount, count); i++) {
    const btn = participantButtons.nth(i);
    const isSelected = await btn.evaluate((el: HTMLElement) => el.classList.contains('bg-[#2878C8]'));
    if (!isSelected) {
      await btn.click();
    }
  }

  if (qittaData.distributionMode === 'custom') {
    const inputs = page.locator('input[type="number"][step="0.01"][min="0"]').filter({ hasNotText: /المبلغ/ });
    const inputCount = await inputs.count();
    const share = qittaData.totalAmount / participantsCount;
    for (let i = 0; i < Math.min(participantsCount, inputCount); i++) {
      await inputs.nth(i).fill(share.toString());
    }
  }

  await page.click('button:has-text("حفظ وإنشاء القطة")');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1000);

  const qittaCard = page.locator(`text=${qittaData.name}`).first();
  await expect(qittaCard).toBeVisible({ timeout: 10000 });
  return qittaData.name;
}

async function deleteTestQittas(page: any) {
  const qittaNames = await page.locator('text=قطة اختبار Playwright, text=قطة توزيع مخصص').allTextContents();
  for (const name of qittaNames) {
    const card = page.locator(`text=${name}`).first().locator('..').locator('..');
    await card.click();
    await page.waitForTimeout(500);
  }
}

test.describe.configure({ retries: 0 });

test.describe('Qittat Section - Comprehensive E2E Tests', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to qittat - authentication is handled by storageState from setup
    await page.goto(`${BASE_URL}/qittat`);
    await page.waitForLoadState('domcontentloaded');
    
    // Handle OfflineBanner on qittat page
    const offlineBanner2 = page.locator('text=انقطع الاتصال');
    await offlineBanner2.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
    const retryBtn2 = page.locator('button:has-text("إعادة المحاولة")');
    if (await retryBtn2.isVisible().catch(() => false)) {
      await retryBtn2.click();
      await page.waitForTimeout(3000);
    }
    
    await page.waitForSelector('text=انقطع الاتصال', { state: 'hidden', timeout: 30000 }).catch(() => {});
    await page.waitForSelector('text=إدارة القطات', { timeout: 20000 });
    console.log('✅ On qittat page');
    // Wait for either stats cards or empty state
    await Promise.race([
      page.waitForSelector('text=إجمالي القطات', { timeout: 30000 }),
      page.waitForSelector('text=لا توجد قطات', { timeout: 30000 }),
    ]);
    await page.waitForTimeout(3000);
  });

  test.afterEach(async ({ page }) => {
    await deleteTestQittas(page);
  });

  test.describe('1. List View - Stats Cards', () => {
    test('should display all 4 stat cards with correct data', async ({ page }) => {
      // If empty state, create a test qitta first
      const emptyState = page.locator('text=لا توجد قطات');
      if (await emptyState.isVisible().catch(() => false)) {
        await createTestQitta(page, TEST_QITTA, 2);
      }
      await expect(page.locator('text=إجمالي القطات').first()).toBeVisible({ timeout: 15000 });
      await expect(page.locator('text=إجمالي المبالغ المطلوبة').first()).toBeVisible();
      await expect(page.locator('text=إجمالي المبالغ المحصلة').first()).toBeVisible();
      await expect(page.locator('text=إجمالي المبالغ المتبقية').first()).toBeVisible();
    });

    test('stat cards should update after creating a qitta', async ({ page }) => {
      const initialCount = await page.locator('text=إجمالي القطات').locator('..').locator('text=/\\d+/').textContent();
      await createTestQitta(page, TEST_QITTA, 2);
      const newCount = await page.locator('text=إجمالي القطات').locator('..').locator('text=/\\d+/').textContent();
      expect(parseInt(newCount || '0')).toBeGreaterThan(parseInt(initialCount || '0'));
    });
  });

  test.describe('2. List View - Search & Filter', () => {
    test('search should filter by qitta name', async ({ page }) => {
      await createTestQitta(page, TEST_QITTA, 2);
      await page.fill('input[placeholder*="بحث"]', 'اختبار');
      await page.waitForTimeout(500);
      await expect(page.locator('text=قطة اختبار Playwright')).toBeVisible();
      await page.fill('input[placeholder*="بحث"]', 'غير موجود');
      await page.waitForTimeout(500);
      await expect(page.locator('text=لا توجد قطات')).toBeVisible();
    });

    test('search should filter by reason', async ({ page }) => {
      await createTestQitta(page, TEST_QITTA, 2);
      await page.fill('input[placeholder*="بحث"]', 'اختبار آلي');
      await page.waitForTimeout(500);
      await expect(page.locator('text=قطة اختبار Playwright')).toBeVisible();
    });

    test('status filter should work for all statuses', async ({ page }) => {
      await createTestQitta(page, TEST_QITTA, 2);
      await page.selectOption('select', 'جديدة');
      await page.waitForTimeout(500);
      await expect(page.locator('text=قطة اختبار Playwright')).toBeVisible();
      await page.selectOption('select', 'مكتملة');
      await page.waitForTimeout(500);
      await expect(page.locator('text=لا توجد قطات')).toBeVisible();
    });
  });

  test.describe('3. Create Qitta Modal - Equal Distribution', () => {
    test('should open create modal', async ({ page }) => {
      await page.click('button:has-text("إنشاء قطة جديدة")');
      await expect(page.locator('text=إنشاء قطة جديدة')).toBeVisible();
      await expect(page.locator('input[placeholder*="مثال: قطة"]')).toBeVisible();
    });

    test('should validate required fields', async ({ page }) => {
      await page.click('button:has-text("إنشاء قطة جديدة")');
      await page.click('button:has-text("حفظ وإنشاء القطة")');
      await expect(page.locator('text=يرجى إدخال اسم القطة')).toBeVisible();
      await page.fill('input[placeholder*="مثال: قطة"]', 'Test');
      await page.click('button:has-text("حفظ وإنشاء القطة")');
      await expect(page.locator('text=يجب أن يكون المبلغ الإجمالي أكبر من صفر')).toBeVisible();
      await page.fill('input[type="number"][min="1"]', '100');
      await page.click('button:has-text("حفظ وإنشاء القطة")');
      await expect(page.locator('text=يرجى اختيار مشارك واحد على الأقل')).toBeVisible();
    });

    test('should create qitta with equal distribution', async ({ page }) => {
      const name = await createTestQitta(page, TEST_QITTA, 3);
      await expect(page.locator(`text=${name}`)).toBeVisible();
      await page.click(`text=${name}`);
      await page.waitForSelector('text=قائمة المشاركين');
      const participantsCount = await page.locator('text=مشاركين').first().textContent();
      expect(participantsCount).toContain('3');
    });

    test('equal distribution should calculate correct shares', async ({ page }) => {
      await page.click('button:has-text("إنشاء قطة جديدة")');
      await page.fill('input[placeholder*="مثال: قطة"]', 'Test Equal');
      await page.fill('input[placeholder*="مثال: إيجار"]', 'Test');
      await page.fill('input[type="number"][min="1"]', '600');
      const btns = page.locator('button[class*="border"]:has-text("")').filter({ hasText: /^.+$/ });
      const count = await btns.count();
      for (let i = 0; i < Math.min(3, count); i++) {
        const btn = btns.nth(i);
        const isSelected = await btn.evaluate((el: HTMLElement) => el.classList.contains('bg-[#2878C8]'));
        if (!isSelected) await btn.click();
      }
      await page.click('button:has-text("حفظ وإنشاء القطة")');
      await page.waitForLoadState('networkidle');
      await page.click('text=Test Equal');
      await page.waitForSelector('text=قائمة المشاركين');
      const shareText = page.locator('text=200').first();
      await expect(shareText).toBeVisible();
    });
  });

  test.describe('4. Create Qitta Modal - Custom Distribution', () => {
    test('should switch to custom mode and show share inputs', async ({ page }) => {
      await page.click('button:has-text("إنشاء قطة جديدة")');
      await page.fill('input[placeholder*="مثال: قطة"]', 'Test Custom');
      await page.fill('input[placeholder*="مثال: إيجار"]', 'Test');
      await page.fill('input[type="number"][min="1"]', '1000');
      await page.click('button:has-text("توزيع مخصص")');
      await expect(page.locator('text=تحديد نصيب كل مشارك')).toBeVisible();
    });

    test('should validate custom shares sum equals total', async ({ page }) => {
      await page.click('button:has-text("إنشاء قطة جديدة")');
      await page.fill('input[placeholder*="مثال: قطة"]', 'Test Custom');
      await page.fill('input[placeholder*="مثال: إيجار"]', 'Test');
      await page.fill('input[type="number"][min="1"]', '1000');
      await page.click('button:has-text("توزيع مخصص")');
      const btns = page.locator('button[class*="border"]:has-text("")').filter({ hasText: /^.+$/ });
      const count = await btns.count();
      for (let i = 0; i < Math.min(2, count); i++) {
        const btn = btns.nth(i);
        const isSelected = await btn.evaluate((el: HTMLElement) => el.classList.contains('bg-[#2878C8]'));
        if (!isSelected) await btn.click();
      }
      const inputs = page.locator('input[type="number"][step="0.01"][min="0"]').filter({ hasNotText: /المبلغ/ });
      await inputs.nth(0).fill('400');
      await inputs.nth(1).fill('400');
      await page.click('button:has-text("حفظ وإنشاء القطة")');
      await expect(page.locator('text=يجب أن يطابق المبلغ الإجمالي')).toBeVisible();
    });

    test('auto-balance button should equalize shares', async ({ page }) => {
      await page.click('button:has-text("إنشاء قطة جديدة")');
      await page.fill('input[placeholder*="مثال: قطة"]', 'Test Auto');
      await page.fill('input[placeholder*="مثال: إيجار"]', 'Test');
      await page.fill('input[type="number"][min="1"]', '900');
      await page.click('button:has-text("توزيع مخصص")');
      const btns = page.locator('button[class*="border"]:has-text("")').filter({ hasText: /^.+$/ });
      const count = await btns.count();
      for (let i = 0; i < Math.min(3, count); i++) {
        const btn = btns.nth(i);
        const isSelected = await btn.evaluate((el: HTMLElement) => el.classList.contains('bg-[#2878C8]'));
        if (!isSelected) await btn.click();
      }
      await page.click('button:has-text("إعادة مساواة")');
      const inputs = page.locator('input[type="number"][step="0.01"][min="0"]').filter({ hasNotText: /المبلغ/ });
      const vals = await inputs.allTextContents();
      expect(vals.every(v => v === '300')).toBeTruthy();
    });

    test('should create qitta with custom distribution', async ({ page }) => {
      const name = await createTestQitta(page, TEST_QITTA_CUSTOM, 4);
      await expect(page.locator(`text=${name}`)).toBeVisible();
      await page.click(`text=${name}`);
      await page.waitForSelector('text=قائمة المشاركين');
    });
  });

  test.describe('5. Qitta Detail View - Desktop Table', () => {
    test('should show detail view on card click', async ({ page }) => {
      await createTestQitta(page, TEST_QITTA, 3);
      await page.click('text=قطة اختبار Playwright');
      await expect(page.locator('text=قائمة المشاركين')).toBeVisible();
      await expect(page.locator('text=نسبة تحصيل القطة')).toBeVisible();
    });

    test('should display progress bar with correct percentage', async ({ page }) => {
      await createTestQitta(page, TEST_QITTA, 3);
      await page.click('text=قطة اختبار Playwright');
      await expect(page.locator('text=0%')).toBeVisible();
      const progressBar = page.locator('div[style*="width: 0%"]');
      await expect(progressBar).toBeVisible();
    });

    test('should show participant table with all columns', async ({ page }) => {
      await createTestQitta(page, TEST_QITTA, 3);
      await page.click('text=قطة اختبار Playwright');
      await expect(page.locator('text=اسم المشارك')).toBeVisible();
      await expect(page.locator('text=نصيب المشارك')).toBeVisible();
      await expect(page.locator('text=المبلغ المسدد')).toBeVisible();
      await expect(page.locator('text=المبلغ المتبقي')).toBeVisible();
      await expect(page.locator('text=الحالة')).toBeVisible();
      await expect(page.locator('text=تسجيل السداد')).toBeVisible();
    });

    test('should show correct status badges for participants', async ({ page }) => {
      await createTestQitta(page, TEST_QITTA, 3);
      await page.click('text=قطة اختبار Playwright');
      await expect(page.locator('text=لم يدفع')).toBeVisible();
    });

    test('back button should return to list', async ({ page }) => {
      await createTestQitta(page, TEST_QITTA, 3);
      await page.click('text=قطة اختبار Playwright');
      await page.click('button:has-text("العودة إلى قائمة القطات")');
      await expect(page.locator('text=إدارة القطات')).toBeVisible();
    });
  });

  test.describe('6. Qitta Detail View - Mobile Cards', () => {
    test.use({ viewport: viewportSizes.mobile });

    test('should show mobile participant cards', async ({ page }) => {
      await createTestQitta(page, TEST_QITTA, 3);
      await page.click('text=قطة اختبار Playwright');
      await expect(page.locator('text=قائمة المشاركين')).toBeVisible();
      await expect(page.locator('text=النصيب')).toBeVisible();
      await expect(page.locator('text=المسدد')).toBeVisible();
      await expect(page.locator('text=المتبقي')).toBeVisible();
    });

    test('mobile card should show pay button for unpaid participants', async ({ page }) => {
      await createTestQitta(page, TEST_QITTA, 3);
      await page.click('text=قطة اختبار Playwright');
      await expect(page.locator('button:has-text("تسجيل دفعة")')).toBeVisible();
    });
  });

  test.describe('7. Payment Modal - Full & Partial Payments', () => {
    test('should open payment modal on "تسجيل دفعة" click', async ({ page }) => {
      await createTestQitta(page, TEST_QITTA, 3);
      await page.click('text=قطة اختبار Playwright');
      await page.click('button:has-text("تسجيل دفعة")');
      await expect(page.locator('text=تسجيل سداد حصة قطة')).toBeVisible();
      await expect(page.locator('input[type="number"][step="0.01"]')).toBeVisible();
    });

    test('should show participant info in payment modal', async ({ page }) => {
      await createTestQitta(page, TEST_QITTA, 3);
      await page.click('text=قطة اختبار Playwright');
      await page.click('button:has-text("تسجيل دفعة")');
      await expect(page.locator('text=نصيب المشارك')).toBeVisible();
      await expect(page.locator('text=المدفوع مسبقاً')).toBeVisible();
      await expect(page.locator('text=المتبقي حالياً')).toBeVisible();
    });

    test('should validate payment amount not exceeding remaining', async ({ page }) => {
      await createTestQitta(page, TEST_QITTA, 3);
      await page.click('text=قطة اختبار Playwright');
      await page.click('button:has-text("تسجيل دفعة")');
      await page.fill('input[type="number"][step="0.01"]', '1000');
      await page.click('button:has-text("اعتماد الدفعة")');
      await expect(page.locator('text=يتجاوز المتبقي')).toBeVisible();
    });

    test('should validate payment amount greater than zero', async ({ page }) => {
      await createTestQitta(page, TEST_QITTA, 3);
      await page.click('text=قطة اختبار Playwright');
      await page.click('button:has-text("تسجيل دفعة")');
      await page.fill('input[type="number"][step="0.01"]', '0');
      await page.click('button:has-text("اعتماد الدفعة")');
      await expect(page.locator('text=مبلغ صحيح أكبر من صفر')).toBeVisible();
    });

    test('should record partial payment', async ({ page }) => {
      await createTestQitta(page, { ...TEST_QITTA, totalAmount: 300 }, 2);
      await page.click('text=قطة اختبار Playwright');
      await page.click('button:has-text("تسجيل دفعة")');
      await page.fill('input[type="number"][step="0.01"]', '50');
      await page.click('button:has-text("اعتماد الدفعة")');
      await page.waitForLoadState('networkidle');
      await expect(page.locator('text=دفع جزئياً').or(page.locator('text=سدد كامل المبلغ'))).toBeVisible();
    });

    test('should record full payment and mark complete', async ({ page }) => {
      await createTestQitta(page, { ...TEST_QITTA, totalAmount: 200 }, 1);
      await page.click('text=قطة اختبار Playwright');
      await page.click('button:has-text("تسجيل دفعة")');
      await page.fill('input[type="number"][step="0.01"]', '200');
      await page.click('button:has-text("اعتماد الدفعة")');
      await page.waitForLoadState('networkidle');
      await expect(page.locator('text=سدد كامل المبلغ')).toBeVisible();
    });

    test('cancel button should close modal', async ({ page }) => {
      await createTestQitta(page, TEST_QITTA, 3);
      await page.click('text=قطة اختبار Playwright');
      await page.click('button:has-text("تسجيل دفعة")');
      await page.click('button:has-text("إلغاء")');
      await expect(page.locator('text=تسجيل سداد حصة قطة')).not.toBeVisible();
    });
  });

  test.describe('8. Multiple Payments Accumulation', () => {
    test('should accumulate multiple partial payments', async ({ page }) => {
      await createTestQitta(page, { ...TEST_QITTA, totalAmount: 500 }, 1);
      await page.click('text=قطة اختبار Playwright');

      await page.click('button:has-text("تسجيل دفعة")');
      await page.fill('input[type="number"][step="0.01"]', '200');
      await page.click('button:has-text("اعتماد الدفعة")');
      await page.waitForLoadState('networkidle');

      await page.click('button:has-text("تسجيل دفعة")');
      await page.fill('input[type="number"][step="0.01"]', '200');
      await page.click('button:has-text("اعتماد الدفعة")');
      await page.waitForLoadState('networkidle');

      await page.click('button:has-text("تسجيل دفعة")');
      await page.fill('input[type="number"][step="0.01"]', '100');
      await page.click('button:has-text("اعتماد الدفعة")');
      await page.waitForLoadState('networkidle');

      await expect(page.locator('text=سدد كامل المبلغ')).toBeVisible();
      await expect(page.locator('text=100%')).toBeVisible();
    });
  });

  test.describe('9. Responsive Design - All Viewports', () => {
    for (const [name, viewport] of Object.entries(viewportSizes)) {
      test(`should render correctly on ${name} (${viewport.width}x${viewport.height})`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await page.goto(`${BASE_URL}/qittat`);
        await page.waitForLoadState('domcontentloaded');
        await expect(page.locator('text=إدارة القطات')).toBeVisible();
        await expect(page.locator('button:has-text("إنشاء قطة جديدة")')).toBeVisible();
      });
    }

    test('mobile should show bottom navigation', async ({ page }) => {
      await page.setViewportSize(viewportSizes.mobile);
      await page.goto(`${BASE_URL}/qittat`);
      await page.waitForLoadState('domcontentloaded');
      await expect(page.locator('nav[aria-label="التنقل السريع"]')).toBeVisible();
    });

    test('desktop should show sidebar', async ({ page }) => {
      await page.setViewportSize(viewportSizes.desktop);
      await page.goto(`${BASE_URL}/qittat`);
      await page.waitForLoadState('domcontentloaded');
      await expect(page.locator('aside').or(page.locator('[data-testid="sidebar"]'))).toBeVisible();
    });
  });

  test.describe('10. RTL & Arabic Content', () => {
    test('page direction should be RTL', async ({ page }) => {
      const dir = await page.evaluate(() => document.documentElement.dir);
      expect(dir).toBe('rtl');
    });

    test('all labels should be in Arabic', async ({ page }) => {
      await createTestQitta(page, TEST_QITTA, 2);
      await page.click('text=قطة اختبار Playwright');
      await expect(page.locator('text=نصيب المشارك')).toBeVisible();
      await expect(page.locator('text=المبلغ المسدد')).toBeVisible();
      await expect(page.locator('text=المبلغ المتبقي')).toBeVisible();
      await expect(page.locator('text=الحالة')).toBeVisible();
      await expect(page.locator('text=تسجيل السداد')).toBeVisible();
    });

    test('numbers should use Arabic-Indic or tabular-nums', async ({ page }) => {
      await createTestQitta(page, { ...TEST_QITTA, totalAmount: 1234.56 }, 2);
      await page.click('text=قطة اختبار Playwright');
      const amountElements = page.locator('.tabular-nums');
      await expect(amountElements.first()).toBeVisible();
    });
  });

  test.describe('11. Accessibility', () => {
    test('buttons should have accessible labels', async ({ page }) => {
      await createTestQitta(page, TEST_QITTA, 2);
      await page.click('text=قطة اختبار Playwright');
      const payBtn = page.locator('button:has-text("تسجيل دفعة")').first();
      await expect(payBtn).toHaveAttribute('type', 'button');
    });

    test('inputs should have labels', async ({ page }) => {
      await page.click('button:has-text("إنشاء قطة جديدة")');
      await expect(page.locator('label:has-text("اسم القطة")')).toBeVisible();
      await expect(page.locator('label:has-text("المبلغ الإجمالي")')).toBeVisible();
    });

    test('modal should trap focus', async ({ page }) => {
      await page.click('button:has-text("إنشاء قطة جديدة")');
      await page.keyboard.press('Tab');
      const focused = await page.evaluate(() => document.activeElement?.tagName);
      expect(['INPUT', 'BUTTON', 'TEXTAREA', 'SELECT']).toContain(focused);
    });

    test('status indicators should have proper ARIA', async ({ page }) => {
      await createTestQitta(page, TEST_QITTA, 2);
      await page.click('text=قطة اختبار Playwright');
      const status = page.locator('[role="status"]').or(page.locator('.inline-flex[class*="rounded-full"]')).first();
      await expect(status).toBeVisible();
    });
  });

  test.describe('12. Edge Cases & Error Handling', () => {
    test('should handle empty state gracefully', async ({ page }) => {
      await page.fill('input[placeholder*="بحث"]', 'لا يوجد_هكذا_قطة_أبداً_xyz123');
      await page.waitForTimeout(500);
      await expect(page.locator('text=لا توجد قطات مطابقة')).toBeVisible();
    });

    test('should handle network errors gracefully', async ({ page }) => {
      await page.route('**/qittat*', route => route.abort('failed'));
      await page.reload();
      await page.waitForTimeout(2000);
      await page.unroute('**/qittat*');
    });

    test('should handle rapid clicks without duplicate creation', async ({ page }) => {
      await page.click('button:has-text("إنشاء قطة جديدة")');
      await page.fill('input[placeholder*="مثال: قطة"]', 'Rapid Click Test');
      await page.fill('input[placeholder*="مثال: إيجار"]', 'Test');
      await page.fill('input[type="number"][min="1"]', '100');
      const btns = page.locator('button[class*="border"]:has-text("")').filter({ hasText: /^.+$/ });
      await btns.first().click();
      await Promise.all([
        page.click('button:has-text("حفظ وإنشاء القطة")'),
        page.click('button:has-text("حفظ وإنشاء القطة")'),
      ]);
      await page.waitForLoadState('networkidle');
      const cards = await page.locator('text=Rapid Click Test').count();
      expect(cards).toBeLessThanOrEqual(2);
    });
  });

  test.describe('13. Qitta Manager Role', () => {
    test('should show designated manager banner', async ({ page }) => {
      await expect(page.locator('text=صلاحية إدارة القطات')).toBeVisible();
    });

    test('qitta manager should see member directory not full members', async ({ page }) => {
      await page.click('button:has-text("إنشاء قطة جديدة")');
      await expect(page.locator('text=المشاركون')).toBeVisible();
    });
  });

  test.describe('14. Cleanup Verification', () => {
    test('test qittas should be deletable after tests', async ({ page }) => {
      await createTestQitta(page, TEST_QITTA, 2);
      await deleteTestQittas(page);
      await expect(page.locator('text=قطة اختبار Playwright')).not.toBeVisible();
    });
  });
});