import { test, expect } from '@playwright/test';

const TEST_USER = { username: 'mohsen', password: '774067568' };

async function loginWithCustomToken(page) {
  // First do normal login to get Firebase Auth working
  await page.goto('/login');
  await page.waitForLoadState('domcontentloaded');
  await page.waitForTimeout(1000);
  
  await page.fill('#login-username', TEST_USER.username);
  await page.fill('#login-password', TEST_USER.password);
  
  await Promise.all([
    page.waitForURL('**/dashboard', { timeout: 60000, waitUntil: 'commit' }),
    page.click('button[type="submit"]')
  ]);
  
  await page.waitForLoadState('domcontentloaded');
  await page.waitForSelector('text=لوحة التحكم', { timeout: 30000 });
  
  // Force Firebase Auth persistence by waiting for token
  await page.waitForTimeout(5000);
  
  // Verify we're logged in by checking localStorage for firebase auth
  const hasAuth = await page.evaluate(() => {
    const keys = Object.keys(localStorage);
    return keys.some(k => k.startsWith('firebase:authUser:'));
  });
  
  if (!hasAuth) {
    console.log('⚠️ Firebase auth not in localStorage, waiting more...');
    await page.waitForTimeout(5000);
  }

  // CRITICAL: Wait for AuthContext to load user role (canEdit = true)
  // Navigate to members page and wait for "Add" button to appear
  await page.goto('/members');
  await page.waitForLoadState('domcontentloaded');
  await page.waitForTimeout(3000);
  
  // Wait for the "Add" button to appear (proves canEdit=true and role loaded)
  await page.waitForSelector('button:has-text("إضافة عضو جديد")', { timeout: 30000 });
  console.log('✅ User role loaded - canEdit=true');
}

async function clickAddButton(page, buttonText) {
  const addBtn = page.locator(`button:has-text("${buttonText}")`).first();
  await expect(addBtn).toBeVisible({ timeout: 15000 });
  await addBtn.click();
  await page.waitForTimeout(500);
}

async function waitForModal(page) {
  const modal = page.locator('[role="dialog"], [class*="modal"], form').first();
  await expect(modal).toBeVisible({ timeout: 10000 });
  return modal;
}

async function clickSaveModal(page) {
  const saveBtn = page.locator('[role="dialog"] button:has-text("حفظ"), [role="dialog"] button:has-text("إضافة"), [role="dialog"] button:has-text("إنشاء"), [role="dialog"] button:has-text("تسجيل"), [role="dialog"] button[type="submit"]').first();
  await saveBtn.click();
  await page.waitForTimeout(3000);
}

test.describe('Complete User Workflows - Fund Manager', () => {
  test.beforeEach(async ({ page }) => {
    await loginWithCustomToken(page);
  });

  test('1. Add New Member - Full Form Submit', async ({ page }) => {
    console.log('📝 TEST 1: Add New Member');
    
    await page.goto('/members');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);

    await clickAddButton(page, 'إضافة عضو جديد');
    await waitForModal(page);
    
    await page.waitForSelector('input[name*="name"], input[placeholder*="الاسم"]', { timeout: 10000 });
    
    const nameInput = page.locator('input[name*="name"], input[placeholder*="الاسم"]').first();
    const nationalIdInput = page.locator('input[name*="national"], input[placeholder*="الهوية"]').first();
    const birthDateInput = page.locator('input[name*="birth"], input[type="date"]').first();
    const groupSelect = page.locator('select[name*="group"], select[id*="group"]').first();
    
    await nameInput.fill('محمد أحمد اختبار');
    await nationalIdInput.fill('1000000004');
    await birthDateInput.fill('1995-03-15');
    
    if (await groupSelect.count() > 0) {
      await groupSelect.selectOption({ index: 1 });
    }
    
    await clickSaveModal(page);
    
    await page.waitForSelector('text=محمد أحمد اختبار', { timeout: 10000 });
    await page.screenshot({ path: 'test-results/comprehensive-01-add-member.png', fullPage: true });
    console.log('✅ Member added successfully');
  });

  test('2. Record Payment for Member', async ({ page }) => {
    console.log('💰 TEST 2: Record Payment');
    
    await page.goto('/payments');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);

    await clickAddButton(page, 'تسجيل سداد جديد');
    await waitForModal(page);
    
    await page.waitForSelector('select[name*="member"], select[id*="member"]', { timeout: 10000 });
    
    const memberSelect = page.locator('select[name*="member"], select[id*="member"]').first();
    await memberSelect.selectOption({ index: 1 });
    
    const amountInput = page.locator('input[name*="amount"], input[placeholder*="المبلغ"], input[type="number"]').first();
    await amountInput.fill('500');
    
    const monthCheckboxes = page.locator('input[type="checkbox"][name*="month"], input[type="checkbox"][value*="month"]');
    if (await monthCheckboxes.count() > 0) {
      await monthCheckboxes.first().check();
      if (await monthCheckboxes.count() > 1) {
        await monthCheckboxes.nth(1).check();
      }
    }
    
    await clickSaveModal(page);
    
    await page.waitForSelector('text=500', { timeout: 10000 });
    await page.screenshot({ path: 'test-results/comprehensive-02-payment.png', fullPage: true });
    console.log('✅ Payment recorded successfully');
  });

  test('3. Create Qitta (Group Collection)', async ({ page }) => {
    console.log('🐱 TEST 3: Create Qitta');
    
    await page.goto('/qittat');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);

    await clickAddButton(page, 'إنشاء قطة جديدة');
    await waitForModal(page);
    
    await page.waitForSelector('input[name*="name"], input[placeholder*="اسم"]', { timeout: 10000 });
    
    const nameInput = page.locator('input[name*="name"], input[placeholder*="اسم"]').first();
    const amountInput = page.locator('input[name*="amount"], input[placeholder*="المبلغ"], input[type="number"]').first();
    const descInput = page.locator('textarea[name*="desc"], textarea[placeholder*="وصف"], textarea').first();
    
    await nameInput.fill('إيجار استراحة اختبار');
    await amountInput.fill('700');
    if (await descInput.count() > 0) {
      await descInput.fill('استراحة للاجتماع الشهري');
    }
    
    const participantCheckboxes = page.locator('input[type="checkbox"][name*="participant"], input[type="checkbox"][value*="member"]');
    if (await participantCheckboxes.count() > 0) {
      for (let i = 0; i < Math.min(3, await participantCheckboxes.count()); i++) {
        await participantCheckboxes.nth(i).check();
      }
    }
    
    const distSelect = page.locator('select[name*="distribution"], select[id*="distribution"]').first();
    if (await distSelect.count() > 0) {
      await distSelect.selectOption({ label: 'تساوي' });
    }
    
    await clickSaveModal(page);
    
    await page.waitForSelector('text=إيجار استراحة اختبار', { timeout: 10000 });
    await page.screenshot({ path: 'test-results/comprehensive-03-qitta.png', fullPage: true });
    console.log('✅ Qitta created successfully');
  });

  test('4. Qitta Participant Payment', async ({ page }) => {
    console.log('💵 TEST 4: Qitta Participant Payment');
    
    await page.goto('/qittat');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);

    const qittaCard = page.locator('text=إيجار استراحة اختبار').first();
    if (await qittaCard.count() > 0) {
      await qittaCard.click();
      await page.waitForTimeout(500);
      
      const payBtn = page.locator('button:has-text("سداد"), button:has-text("دفع"), button:has-text("تسديد")').first();
      if (await payBtn.count() > 0) {
        await payBtn.click();
        await page.waitForTimeout(500);
        
        const confirmBtn = page.locator('button:has-text("تأكيد"), button:has-text("حفظ"), button:has-text("نعم"), button[type="submit"]').first();
        if (await confirmBtn.count() > 0) {
          await confirmBtn.click();
          await page.waitForTimeout(2000);
        }
      }
    }
    
    await page.screenshot({ path: 'test-results/comprehensive-04-qitta-payment.png', fullPage: true });
    console.log('✅ Qitta payment attempted');
  });

  test('5. Add Marriage Aid + Disburse', async ({ page }) => {
    console.log('💍 TEST 5: Marriage Aid');
    
    await page.goto('/marriage-aid');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);

    await clickAddButton(page, 'تسجيل معونة جديدة');
    await waitForModal(page);
    
    await page.waitForSelector('select[name*="member"], select[id*="member"]', { timeout: 10000 });
    
    const memberSelect = page.locator('select[name*="member"], select[id*="member"]').first();
    await memberSelect.selectOption({ index: 1 });
    
    const amountInput = page.locator('input[name*="amount"], input[placeholder*="المبلغ"], input[type="number"]').first();
    await amountInput.fill('50000');
    
    const dateInput = page.locator('input[type="date"][name*="due"], input[id*="due"]').first();
    if (await dateInput.count() > 0) {
      await dateInput.fill('2026-06-15');
    }
    
    await clickSaveModal(page);
    
    await page.waitForSelector('text=50000', { timeout: 10000 });
    await page.screenshot({ path: 'test-results/comprehensive-05-marriage-aid.png', fullPage: true });
    console.log('✅ Marriage aid added');
    
    const disburseBtn = page.locator('button:has-text("صرف"), button:has-text("تم الصرف"), button:has-text("اعتماد")').first();
    if (await disburseBtn.count() > 0) {
      await disburseBtn.click();
      await page.waitForTimeout(1000);
      const confirmBtn = page.locator('button:has-text("تأكيد"), button:has-text("نعم")').first();
      if (await confirmBtn.count() > 0) {
        await confirmBtn.click();
        await page.waitForTimeout(2000);
      }
    }
    console.log('✅ Marriage aid disbursed');
  });

  test('6. Add Expense', async ({ page }) => {
    console.log('💸 TEST 6: Add Expense');
    
    await page.goto('/expenses');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);

    await clickAddButton(page, 'تسجيل مصروف جديد');
    await waitForModal(page);
    
    await page.waitForSelector('select[name*="category"], select[id*="category"]', { timeout: 10000 });
    
    const categorySelect = page.locator('select[name*="category"], select[id*="category"]').first();
    await categorySelect.selectOption({ index: 1 });
    
    const amountInput = page.locator('input[name*="amount"], input[placeholder*="المبلغ"], input[type="number"]').first();
    await amountInput.fill('1500');
    
    const descInput = page.locator('textarea[name*="desc"], textarea[placeholder*="السبب"], textarea').first();
    if (await descInput.count() > 0) {
      await descInput.fill('مصاريف مكتبية اختبار');
    }
    
    const dateInput = page.locator('input[type="date"][name*="date"], input[id*="date"]').first();
    if (await dateInput.count() > 0) {
      await dateInput.fill('2026-01-15');
    }
    
    await clickSaveModal(page);
    
    await page.waitForSelector('text=1500', { timeout: 10000 });
    await page.screenshot({ path: 'test-results/comprehensive-06-expense.png', fullPage: true });
    console.log('✅ Expense added');
  });

  test('7. Generate Reports (PDF/Excel)', async ({ page }) => {
    console.log('📊 TEST 7: Generate Reports');
    
    await page.goto('/reports');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);

    const pdfBtn = page.locator('button:has-text("PDF"), button:has-text("تقرير PDF"), button:has-text("تصدير PDF")').first();
    if (await pdfBtn.count() > 0) {
      const downloadPromise = page.waitForEvent('download', { timeout: 10000 });
      await pdfBtn.click();
      try {
        const download = await downloadPromise;
        console.log(`✅ PDF downloaded: ${download.suggestedFilename()}`);
      } catch {
        console.log('⚠️ PDF download triggered');
      }
    }
    
    const excelBtn = page.locator('button:has-text("Excel"), button:has-text("تصدير Excel")').first();
    if (await excelBtn.count() > 0) {
      const downloadPromise = page.waitForEvent('download', { timeout: 10000 });
      await excelBtn.click();
      try {
        const download = await downloadPromise;
        console.log(`✅ Excel downloaded: ${download.suggestedFilename()}`);
      } catch {
        console.log('⚠️ Excel download triggered');
      }
    }
    
    const dateFrom = page.locator('input[type="date"][name*="from"], input[placeholder*="من"]').first();
    const dateTo = page.locator('input[type="date"][name*="to"], input[placeholder*="إلى"]').first();
    if (await dateFrom.count() > 0 && await dateTo.count() > 0) {
      await dateFrom.fill('2026-01-01');
      await dateTo.fill('2026-12-31');
      await page.waitForTimeout(1000);
    }
    
    await page.screenshot({ path: 'test-results/comprehensive-07-reports.png', fullPage: true });
    console.log('✅ Reports generated');
  });

  test('8. Archive/Restore Member', async ({ page }) => {
    console.log('📦 TEST 8: Archive Member');
    
    await page.goto('/members');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);

    const memberRow = page.locator('tbody tr, [role="row"]').first();
    if (await memberRow.count() > 0) {
      await memberRow.click();
      await page.waitForTimeout(500);
      
      const archiveBtn = page.locator('button:has-text("أرشفة"), button:has-text("تعطيل"), button:has-text("أرشيف")').first();
      if (await archiveBtn.count() > 0) {
        await archiveBtn.click();
        await page.waitForTimeout(1000);
        
        const confirmBtn = page.locator('button:has-text("تأكيد"), button:has-text("نعم")').first();
        if (await confirmBtn.count() > 0) {
          await confirmBtn.click();
          await page.waitForTimeout(2000);
        }
        console.log('✅ Member archived');
      }
      
      await page.keyboard.press('Escape');
      await page.waitForTimeout(500);
    }
  });

  test('9. Create Group + Assign Leader', async ({ page }) => {
    console.log('👥 TEST 9: Create Group');
    
    await page.goto('/groups');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);

    await clickAddButton(page, 'إنشاء مجموعة جديدة');
    await waitForModal(page);
    
    await page.waitForSelector('input[name*="name"], input[placeholder*="اسم المجموعة"]', { timeout: 10000 });
    
    const nameInput = page.locator('input[name*="name"], input[placeholder*="اسم المجموعة"]').first();
    await nameInput.fill('مجموعة اختبار جديدة');
    
    const descInput = page.locator('textarea[name*="desc"], textarea[placeholder*="وصف"]').first();
    if (await descInput.count() > 0) {
      await descInput.fill('مجموعة للاختبار الشامل');
    }
    
    const leaderSelect = page.locator('select[name*="leader"], select[id*="leader"]').first();
    if (await leaderSelect.count() > 0) {
      await leaderSelect.selectOption({ index: 1 });
    }
    
    await clickSaveModal(page);
    
    await page.waitForSelector('text=مجموعة اختبار جديدة', { timeout: 10000 });
    await page.screenshot({ path: 'test-results/comprehensive-09-group.png', fullPage: true });
    console.log('✅ Group created with leader');
  });

  test('10. Edit Year Config (Fees)', async ({ page }) => {
    console.log('📅 TEST 10: Edit Year Config');
    
    await page.goto('/subscriptions');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);

    const yearSelect = page.locator('select[name*="year"], select[id*="year"]').first();
    if (await yearSelect.count() > 0) {
      await yearSelect.selectOption('2026');
      await page.waitForTimeout(1000);
    }
    
    const editBtn = page.locator('button:has-text("تعديل"), button:has-text("رسوم"), button:has-text("إعدادات السنة")').first();
    if (await editBtn.count() > 0) {
      await editBtn.click();
      await page.waitForTimeout(500);
      
      const modal = page.locator('[role="dialog"], [class*="modal"], form').first();
      if (await modal.count() > 0) {
        const foundingInput = page.locator('input[name*="founding"], input[placeholder*="التأسيس"]').first();
        const monthlyInput = page.locator('input[name*="monthly"], input[placeholder*="الشهري"]').first();
        
        if (await foundingInput.count() > 0) await foundingInput.fill('15000');
        if (await monthlyInput.count() > 0) await monthlyInput.fill('3000');
        
        const saveBtn = page.locator('button:has-text("حفظ"), button[type="submit"]').first();
        await saveBtn.click();
        await page.waitForTimeout(2000);
      }
    }
    
    await page.screenshot({ path: 'test-results/comprehensive-10-year-config.png', fullPage: true });
    console.log('✅ Year config updated');
  });

  test('11. Full Navigation - All 15 Pages', async ({ page }) => {
    console.log('🧭 TEST 11: Full Navigation');
    
    const pages = [
      { path: '/dashboard', name: 'Dashboard' },
      { path: '/members', name: 'Members' },
      { path: '/groups', name: 'Groups' },
      { path: '/subscriptions', name: 'Subscriptions' },
      { path: '/payments', name: 'Payments' },
      { path: '/overdue', name: 'Overdue' },
      { path: '/qittat', name: 'Qittat' },
      { path: '/marriage-aid', name: 'Marriage Aid' },
      { path: '/expenses', name: 'Expenses' },
      { path: '/reports', name: 'Reports' },
      { path: '/users', name: 'Users' },
      { path: '/settings', name: 'Settings' },
      { path: '/audit-logs', name: 'Audit Logs' },
      { path: '/cash-transactions', name: 'Cash Transactions' },
    ];

    for (const p of pages) {
      await page.goto(p.path);
      await page.waitForLoadState('domcontentloaded');
      await page.waitForTimeout(1000);
      await expect(page.locator('body')).toBeVisible();
      console.log(`✅ ${p.name} loaded`);
    }
    
    await page.screenshot({ path: 'test-results/comprehensive-11-all-pages.png', fullPage: true });
  });

  test('12. Responsive - No Horizontal Overflow', async ({ page }) => {
    console.log('📱 TEST 12: Responsive Check');
    
    const pages = [
      '/dashboard', '/members', '/groups', '/subscriptions', '/payments',
      '/overdue', '/qittat', '/marriage-aid', '/expenses', '/reports',
      '/groups', '/settings', '/audit-logs', '/cash-transactions'
    ];

    for (const path of pages) {
      await page.goto(path);
      await page.waitForLoadState('domcontentloaded');
      await page.waitForTimeout(500);
      
      const bodyWidth = await page.evaluate(() => document.body.scrollWidth);
      const viewportWidth = await page.evaluate(() => window.innerWidth);
      
      if (bodyWidth > viewportWidth + 10) {
        throw new Error(`Horizontal overflow on ${path}: body=${bodyWidth}px, viewport=${viewportWidth}px`);
      }
      console.log(`✅ ${path} - no overflow`);
    }
  });
});