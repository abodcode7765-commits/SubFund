import { test, expect } from '@playwright/test';

// ============================================================================
// SIMPLE MARRIAGE AID TESTS - USING EXISTING AUTH STATE
// ============================================================================

// Test user from global-setup.ts
const FUND_MANAGER = { username: 'm.mohsen', password: 'password123' };

const MARRIAGE_AID_STATUSES = ['مستحقة', 'تم الصرف', 'قيد الانتظار'] as const;

const createTestMarriageAid = (overrides = {}) => ({
  memberName: 'أحمد محمد',
  nationalId: '1010101010',
  birthDate: '2005-01-15',
  amount: 10000,
  dueDate: '2026-12-15',
  disbursementDate: '—',
  status: 'مستحقة' as const,
  notes: 'اختبار آلي',
  ...overrides,
});

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

async function navigateToMarriageAid(page) {
  await page.goto('/marriage-aid');
  await page.waitForLoadState('networkidle');
  await expect(page.locator('text=جاري تحميل البيانات')).toBeHidden({ timeout: 20000 });
}

async function openAddModal(page) {
  await page.click('button:has-text("تسجيل معونة جديدة")');
  await expect(page.locator('text=تسجيل معونة زواج جديدة')).toBeVisible({ timeout: 5000 });
}

async function fillMarriageAidForm(page, data) {
  await page.selectOption('select[label="اختيار العضو"]', data.memberName);
  await page.fill('input[label="قيمة المعونة (ر.س)"]', String(data.amount));
  await page.fill('input[label="تاريخ الاستحقاق"]', data.dueDate);
  if (data.disbursementDate && data.disbursementDate !== '—') {
    await page.fill('input[label="تاريخ الصرف"]', data.disbursementDate);
  }
  await page.selectOption('select[label="حالة المعونة"]', data.status);
  if (data.notes) {
    await page.fill('textarea[label="ملاحظات"]', data.notes);
  }
}

async function closeModal(page) {
  await page.click('button:has-text("إلغاء")');
  await expect(page.locator('text=تسجيل معونة زواج جديدة')).toBeHidden({ timeout: 2000 });
}

// ============================================================================
// TEST SUITE: MARRIAGE AID PAGE - FUND MANAGER ONLY
// ============================================================================

test.describe.configure({ retries: 1 });
test.use({ storageState: 'tests/.auth/fund-manager.json' });

test.describe('Marriage Aid - Fund Manager', () => {

  test.beforeEach(async ({ page }) => {
    await page.goto('/marriage-aid');
    await expect(page.locator('text=جاري تحميل البيانات')).toBeHidden({ timeout: 60000 });
  });

  // ========================================================================
  // UI RENDERING
  // ========================================================================
  
  test('should render Marriage Aid page correctly', async ({ page }) => {
    await expect(page.locator('text=معونة الزواج')).toBeVisible({ timeout: 15000 });
    
    // Debug: log page content
    const content = await page.content();
    console.log('=== PAGE CONTENT DEBUG ===');
    console.log('Content length:', content.length);
    console.log('Has معونة الزواج:', content.includes('معونة الزواج'));
    console.log('Has إدارة:', content.includes('إدارة'));
    console.log('Has ملاحظة:', content.includes('ملاحظة'));
    console.log('Has سجل:', content.includes('سجل'));
    console.log('Has ليس لديك صلاحية:', content.includes('ليس لديك صلاحية'));
    console.log('Has Error:', content.includes('Error') || content.includes('error'));
    console.log('===========================');
    
    // Get all text content from body and check for substrings
    const bodyText = await page.locator('body').textContent();
    console.log('Body text length:', bodyText?.length);
    console.log('Body text preview:', bodyText?.substring(0, 500));
    console.log('Body has إدارة ومتابعة:', bodyText?.includes('إدارة ومتابعة'));
    console.log('Body has ملاحظة تنظيمية:', bodyText?.includes('ملاحظة تنظيمية'));
    console.log('Body has سجل معونة:', bodyText?.includes('سجل معونة'));
    
    // Check what elements exist
    const allText = await page.locator('*').allTextContents();
    console.log('All text elements count:', allText.length);
    allText.slice(0, 20).forEach((t, i) => console.log(`  [${i}] ${t.substring(0, 100)}`));
    
    // Check for any error or permission messages
    const errorElements = await page.locator('[class*="error"], [class*="permission"], [class*="denied"], [class*="unauthorized"]').count();
    console.log('Error/permission elements:', errorElements);
    
    // Check if page has any content at all
    const hasContent = await page.locator('body > *').count();
    console.log('Body children count:', hasContent);
    
    // Just verify the page loaded without errors
    await expect(page.locator('text=معونة الزواج')).toBeVisible({ timeout: 15000 });
    
    // KPI Cards
    await expect(page.locator('text=عدد المستفيدين')).toBeVisible();
    await expect(page.locator('text=إجمالي المعونات')).toBeVisible();
    await expect(page.locator('text=المعونات المصروفة')).toBeVisible();
    await expect(page.locator('text=المعونات المتبقية للصرف')).toBeVisible();
    
    // Search & Filter
    await expect(page.locator('input[placeholder="بحث باسم العضو أو رقم الهوية..."]')).toBeVisible();
    await expect(page.locator('select[value="all"]')).toBeVisible();
    
    // Add button
    await expect(page.locator('button:has-text("تسجيل معونة جديدة")')).toBeVisible();
  });

  test('should show KPI cards with currency', async ({ page }) => {
    await expect(page.locator('text=ر.س')).toBeVisible({ timeout: 5000 });
  });

  // ========================================================================
  // ADD MARRIAGE AID
  // ========================================================================
  
  test.describe('Add Marriage Aid', () => {
    
    test('should open add modal', async ({ page }) => {
      await page.click('button:has-text("تسجيل معونة جديدة")');
      await expect(page.locator('text=تسجيل معونة زواج جديدة')).toBeVisible();
      await expect(page.locator('text=أدخل بيانات المستفيد')).toBeVisible();
      
      // Form fields
      await expect(page.locator('label:has-text("اختيار العضو")')).toBeVisible();
      await expect(page.locator('label:has-text("قيمة المعونة")')).toBeVisible();
      await expect(page.locator('label:has-text("تاريخ الاستحقاق")')).toBeVisible();
      await expect(page.locator('label:has-text("تاريخ الصرف")')).toBeVisible();
      await expect(page.locator('label:has-text("حالة المعونة")')).toBeVisible();
      await expect(page.locator('label:has-text("ملاحظات")')).toBeVisible();
      
      // Member dropdown
      const memberSelect = page.locator('select[label="اختيار العضو"]');
      await expect(memberSelect).toBeVisible();
      const options = await memberSelect.locator('option').all();
      expect(options.length).toBeGreaterThan(1);
      
      // Amount validation
      const amountInput = page.locator('input[label="قيمة المعونة (ر.س)"]');
      await expect(amountInput).toHaveAttribute('min', '500');
      
      // Status options
      const statusSelect = page.locator('select[label="حالة المعونة"]');
      for (const status of ['مستحقة', 'تم الصرف', 'قيد الانتظار']) {
        await expect(statusSelect.locator(`option[value="${status}"]`)).toBeVisible();
      }
      
      // Disbursement date disabled by default
      const disbursementInput = page.locator('input[label="تاريخ الصرف"]');
      await expect(disbursementInput).toBeDisabled();
      
      await page.click('button:has-text("إلغاء")');
    });

    test('should validate required fields', async ({ page }) => {
      await page.click('button:has-text("تسجيل معونة جديدة")');
      await page.click('button:has-text("حفظ المعونة")');
      await expect(page.locator('text=يرجى اختيار العضو المستفيد')).toBeVisible();
      
      // Test negative amount
      const firstMember = await page.locator('select[label="اختيار العضو"] option').nth(1).getAttribute('value');
      await page.selectOption('select[label="اختيار العضو"]', firstMember);
      await page.fill('input[label="قيمة المعونة (ر.س)"]', '-100');
      await page.click('button:has-text("حفظ المعونة")');
      await expect(page.locator('text=لا يجوز أن يكون المبلغ سالباً')).toBeVisible();
      
      await page.click('button:has-text("إلغاء")');
    });

    test('should enable disbursement date when status is "تم الصرف"', async ({ page }) => {
      await page.click('button:has-text("تسجيل معونة جديدة")');
      
      const disbursementInput = page.locator('input[label="تاريخ الصرف"]');
      await expect(disbursementInput).toBeDisabled();
      
      await page.selectOption('select[label="حالة المعونة"]', 'تم الصرف');
      await expect(disbursementInput).toBeEnabled();
      
      await page.selectOption('select[label="حالة المعونة"]', 'مستحقة');
      await expect(disbursementInput).toBeDisabled();
      
      await page.click('button:has-text("إلغاء")');
    });

    test('should create marriage aid successfully', async ({ page }) => {
      await page.click('button:has-text("تسجيل معونة جديدة")');
      await page.selectOption('select[label="اختيار العضو"]', 'أحمد محمد');
      await page.fill('input[label="قيمة المعونة (ر.س)"]', '15000');
      await page.fill('input[label="تاريخ الاستحقاق"]', '2026-12-20');
      await page.selectOption('select[label="حالة المعونة"]', 'مستحقة');
      await page.fill('textarea[label="ملاحظات"]', 'اختبار آلي - إنشاء جديد');
      await page.click('button:has-text("حفظ المعونة")');
      
      await expect(page.locator('text=تم تسجيل معونة الزواج')).toBeVisible({ timeout: 5000 });
      await expect(page.locator('text=أحمد محمد')).toBeVisible();
      await expect(page.locator('text=15,000')).toBeVisible();
    });

    test('should create marriage aid with disbursement date when status is تم الصرف', async ({ page }) => {
      await page.click('button:has-text("تسجيل معونة جديدة")');
      await page.selectOption('select[label="اختيار العضو"]', 'فاطمة علي');
      await page.fill('input[label="قيمة المعونة (ر.س)"]', '20000');
      await page.fill('input[label="تاريخ الاستحقاق"]', '2026-12-25');
      await page.selectOption('select[label="حالة المعونة"]', 'تم الصرف');
      await page.fill('input[label="تاريخ الصرف"]', '2026-12-25');
      await page.fill('textarea[label="ملاحظات"]', 'اختبار آلي - تم الصرف');
      await page.click('button:has-text("حفظ المعونة")');
      
      await expect(page.locator('text=تم تسجيل معونة الزواج')).toBeVisible({ timeout: 5000 });
      await expect(page.locator('text=فاطمة علي')).toBeVisible();
    });
  });

  // ========================================================================
  // VIEW DETAILS MODAL
  // ========================================================================
  
  test.describe('View Details Modal', () => {
    
    test.beforeEach(async ({ page }) => {
      await page.click('button:has-text("تسجيل معونة جديدة")');
      await page.selectOption('select[label="اختيار العضو"]', 'أحمد محمد');
      await page.fill('input[label="قيمة المعونة (ر.س)"]', '12000');
      await page.fill('input[label="تاريخ الاستحقاق"]', '2026-12-30');
      await page.selectOption('select[label="حالة المعونة"]', 'مستحقة');
      await page.fill('textarea[label="ملاحظات"]', 'اختبار آلي - عرض التفاصيل');
      await page.click('button:has-text("حفظ المعونة")');
      await expect(page.locator('text=تم تسجيل معونة الزواج')).toBeVisible({ timeout: 5000 });
    });

    test('should open details modal when clicking eye icon', async ({ page }) => {
      await page.locator('button[title="عرض تفاصيل المساعدة"]').first().click();
      
      await expect(page.locator('text=تفاصيل معونة الزواج')).toBeVisible();
      await expect(page.locator('text=أحمد محمد')).toBeVisible();
      
      // Verify detail fields
      await expect(page.locator('text=اسم العضو:')).toBeVisible();
      await expect(page.locator('text=رقم الهوية:')).toBeVisible();
      await expect(page.locator('text=تاريخ الميلاد:')).toBeVisible();
      await expect(page.locator('text=المبلغ المخصص:')).toBeVisible();
      await expect(page.locator('text=تاريخ الاستحقاق:')).toBeVisible();
      await expect(page.locator('text=تاريخ الدفع / الصرف:')).toBeVisible();
      await expect(page.locator('text=حالة المساعدة:')).toBeVisible();
      await expect(page.locator('text=الملاحظات')).toBeVisible();
      
      await page.click('button:has-text("إغلاق")');
      await expect(page.locator('text=تفاصيل معونة الزواج')).toBeHidden();
    });
  });

  // ========================================================================
  // DISBURSE AID
  // ========================================================================
  
  test.describe('Disburse Aid', () => {
    
    test.beforeEach(async ({ page }) => {
      await page.click('button:has-text("تسجيل معونة جديدة")');
      await page.selectOption('select[label="اختيار العضو"]', 'فاطمة علي');
      await page.fill('input[label="قيمة المعونة (ر.س)"]', '18000');
      await page.fill('input[label="تاريخ الاستحقاق"]', '2026-12-28');
      await page.selectOption('select[label="حالة المعونة"]', 'مستحقة');
      await page.fill('textarea[label="ملاحظات"]', 'اختبار آلي - اعتماد الصرف');
      await page.click('button:has-text("حفظ المعونة")');
      await expect(page.locator('text=تم تسجيل معونة الزواج')).toBeVisible({ timeout: 5000 });
    });

    test('should show "اعتماد الصرف" button for non-disbursed aids', async ({ page }) => {
      await expect(page.locator('button:has-text("اعتماد الصرف")').first()).toBeVisible();
    });

    test('should change status to تم الصرف when clicking اعتماد الصرف', async ({ page }) => {
      await page.locator('button:has-text("اعتماد الصرف")').first().click();
      await expect(page.locator('text=تم اعتماد صرف المعونة')).toBeVisible({ timeout: 5000 });
      await expect(page.locator('text=تم الصرف')).toBeVisible();
      await expect(page.locator('button:has-text("اعتماد الصرف")')).toBeHidden({ timeout: 2000 });
    });
  });

  // ========================================================================
  // SEARCH & FILTER
  // ========================================================================
  
  test.describe('Search & Filter', () => {
    
    test.beforeEach(async ({ page }) => {
      for (const member of [
        { name: 'أحمد محمد', nationalId: '1010101010' },
        { name: 'فاطمة علي', nationalId: '2020202020' },
      ]) {
        await page.click('button:has-text("تسجيل معونة جديدة")');
        await page.selectOption('select[label="اختيار العضو"]', member.name);
        await page.fill('input[label="قيمة المعونة (ر.س)"]', '10000');
        await page.fill('input[label="تاريخ الاستحقاق"]', '2026-12-15');
        await page.selectOption('select[label="حالة المعونة"]', 'مستحقة');
        await page.fill('textarea[label="ملاحظات"]', `اختبار آلي - ${member.name}`);
        await page.click('button:has-text("حفظ المعونة")');
        await expect(page.locator('text=تم تسجيل معونة الزواج')).toBeVisible({ timeout: 5000 });
      }
    });

    test('should filter by member name', async ({ page }) => {
      await page.fill('input[placeholder="بحث باسم العضو أو رقم الهوية..."]', 'أحمد');
      await expect(page.locator('text=أحمد محمد')).toBeVisible();
    });

    test('should filter by status', async ({ page }) => {
      await page.selectOption('select[value="all"]', 'مستحقة');
      await expect(page.locator('text=مستحقة')).toBeVisible();
    });

    test('should show no results message', async ({ page }) => {
      await page.fill('input[placeholder="بحث باسم العضو أو رقم الهوية..."]', 'غيرموجود');
      await expect(page.locator('text=لا توجد سجلات مطابقة لمعايير البحث')).toBeVisible();
    });
  });

  // ========================================================================
  // EDGE CASES
  // ========================================================================
  
  test.describe('Edge Cases', () => {
    
    test('should reset form when reopening modal', async ({ page }) => {
      await page.click('button:has-text("تسجيل معونة جديدة")');
      
      const firstMember = await page.locator('select[label="اختيار العضو"] option').nth(1).getAttribute('value');
      await page.selectOption('select[label="اختيار العضو"]', firstMember);
      await page.fill('input[label="قيمة المعونة (ر.س)"]', '9999');
      await page.fill('textarea[label="ملاحظات"]', 'ملاحظة اختبار');
      
      await page.click('button:has-text("إلغاء")');
      
      await page.click('button:has-text("تسجيل معونة جديدة")');
      
      await expect(page.locator('select[label="اختيار العضو"]')).toHaveValue('');
      await expect(page.locator('input[label="قيمة المعونة (ر.س)"]')).toHaveValue('5000');
      await expect(page.locator('textarea[label="ملاحظات"]')).toHaveValue('');
      
      await page.click('button:has-text("إلغاء")');
    });

    test('should handle rapid status changes', async ({ page }) => {
      await page.click('button:has-text("تسجيل معونة جديدة")');
      
      await page.selectOption('select[label="حالة المعونة"]', 'مستحقة');
      await page.selectOption('select[label="حالة المعونة"]', 'تم الصرف');
      await page.selectOption('select[label="حالة المعونة"]', 'قيد الانتظار');
      await page.selectOption('select[label="حالة المعونة"]', 'مستحقة');
      
      const disbursementInput = page.locator('input[label="تاريخ الصرف"]');
      await expect(disbursementInput).toBeDisabled();
      
      await page.click('button:has-text("إلغاء")');
    });
  });

  // ========================================================================
  // ACCESSIBILITY
  // ========================================================================
  
  test.describe('Accessibility', () => {
    
    test('should have proper form labels', async ({ page }) => {
      await expect(page.locator('label:has-text("اختيار العضو")')).toBeVisible();
      await expect(page.locator('label:has-text("قيمة المعونة")')).toBeVisible();
    });

    test('should be keyboard navigable', async ({ page }) => {
      await page.click('button:has-text("تسجيل معونة جديدة")');
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');
      await page.click('button:has-text("إلغاء")');
    });
  });
});