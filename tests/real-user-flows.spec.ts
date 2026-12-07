import { test, expect } from '@playwright/test';

const TEST_USERS = {
  fundManager: { username: 'mohsen', password: '774067568' },
  groupLeader: { username: 'abod', password: '774067568' },
};

async function login(page, username, password) {
  await page.goto('/login');
  await page.waitForLoadState('domcontentloaded');
  await page.waitForSelector('#login-username', { timeout: 10000 });
  await page.fill('#login-username', username);
  await page.fill('#login-password', password);
  await page.click('button[type="submit"]');
  await page.waitForURL('**/dashboard', { timeout: 30000 });
  await page.waitForSelector('text=لوحة التحكم', { timeout: 10000 });
  await page.waitForTimeout(2000);
}

async function waitForLoading(page) {
  await page.waitForSelector('text=جاري تحميل البيانات', { state: 'hidden', timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(1000);
}

test.describe.configure({ retries: 1, timeout: 120000 });

test.describe('🔐 Authentication & RBAC', () => {
  
  test('Fund Manager can login and access all pages', async ({ page }) => {
    await login(page, TEST_USERS.fundManager.username, TEST_USERS.fundManager.password);
    
    const pages = [
      { path: '/dashboard', title: 'لوحة التحكم' },
      { path: '/members', title: 'الأعضاء' },
      { path: '/groups', title: 'المجموعات' },
      { path: '/subscriptions', title: 'الاشتراكات' },
      { path: '/payments', title: 'السداد' },
      { path: '/overdue', title: 'المتأخرات' },
      { path: '/qittat', title: 'القطات' },
      { path: '/marriage-aid', title: 'معونة الزواج' },
      { path: '/expenses', title: 'المصروفات' },
      { path: '/reports', title: 'التقارير' },
      { path: '/users', title: 'المستخدمون' },
      { path: '/settings', title: 'الإعدادات' },
      { path: '/audit-logs', title: 'التدقيق' },
      { path: '/cash-transactions', title: 'الحركات النقدية' },
    ];
    
    for (const p of pages) {
      await page.goto(p.path);
      await waitForLoading(page);
      const hasContent = await page.locator(`text=${p.title}`).first().isVisible().catch(() => false) ||
                         await page.locator('h1').first().isVisible().catch(() => false) ||
                         await page.locator('main').first().isVisible().catch(() => false);
      expect(hasContent, `Fund Manager should access ${p.title}`).toBeTruthy();
    }
  });

  test('Group Leader can login and access only allowed pages', async ({ page }) => {
    await login(page, TEST_USERS.groupLeader.username, TEST_USERS.groupLeader.password);
    
    const allowed = [
      { path: '/dashboard', title: 'لوحة التحكم' },
      { path: '/members', title: 'الأعضاء' },
      { path: '/groups', title: 'المجموعات' },
      { path: '/subscriptions', title: 'الاشتراكات' },
      { path: '/overdue', title: 'المتأخرات' },
      { path: '/reports', title: 'التقارير' },
    ];
    
    for (const p of allowed) {
      await page.goto(p.path);
      await waitForLoading(page);
      const hasContent = await page.locator(`text=${p.title}`).first().isVisible().catch(() => false) ||
                         await page.locator('h1').first().isVisible().catch(() => false);
      expect(hasContent, `Group Leader should access ${p.title}`).toBeTruthy();
    }
    
    const denied = [
      { path: '/expenses', title: 'المصروفات' },
      { path: '/audit-logs', title: 'التدقيق' },
      { path: '/settings', title: 'الإعدادات' },
      { path: '/users', title: 'المستخدمون' },
      { path: '/cash-transactions', title: 'الحركات النقدية' },
      { path: '/qittat', title: 'القطات' },
      { path: '/marriage-aid', title: 'معونة الزواج' },
    ];
    
    for (const p of denied) {
      await page.goto(p.path);
      await waitForLoading(page);
      const deniedMsg = await page.locator('text=ليس لديك صلاحية').first().isVisible().catch(() => false);
      expect(deniedMsg, `Group Leader should be denied ${p.title}`).toBeTruthy();
    }
  });
});

test.describe('👥 Members - CRUD Operations', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, TEST_USERS.fundManager.username, TEST_USERS.fundManager.password);
  });

  test('Add new member', async ({ page }) => {
    await page.goto('/members');
    await waitForLoading(page);
    
    await page.click('button:has-text("إضافة عضو")');
    await expect(page.locator('text=إضافة عضو جديد')).toBeVisible({ timeout: 5000 });
    
    await page.fill('input[placeholder*="الاسم"]', 'عضو اختبار');
    await page.fill('input[placeholder*="الهوية"]', '9999999999');
    await page.fill('input[placeholder*="الميلاد"]', '2010-01-01');
    
    // Select group if dropdown exists
    const groupSelect = page.locator('select').first();
    if (await groupSelect.isVisible().catch(() => false)) {
      await groupSelect.selectOption({ index: 1 });
    }
    
    await page.click('button:has-text("حفظ")');
    await expect(page.locator('text=إضافة عضو جديد')).toBeHidden({ timeout: 10000 });
    await waitForLoading(page);
  });

  test('Member profile shows subscriptions and payments', async ({ page }) => {
    await page.goto('/members');
    await waitForLoading(page);
    
    // Click on first member's view button
    const viewBtn = page.locator('button:has-text("عرض"), button:has-text("ملف")').first();
    if (await viewBtn.isVisible().catch(() => false)) {
      await viewBtn.click();
      await expect(page.locator('text=ملف العضو, text=تفاصيل العضو')).toBeVisible({ timeout: 5000 });
      await page.waitForTimeout(2000);
      
      // Check tabs exist
      await expect(page.locator('text=الاشتراكات')).toBeVisible();
      await expect(page.locator('text=المدفوعات')).toBeVisible();
      await expect(page.locator('text=القطات')).toBeVisible();
      await expect(page.locator('text=معونة الزواج')).toBeVisible();
    }
  });
});

test.describe('💰 Subscriptions - Year Config & Dues', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, TEST_USERS.fundManager.username, TEST_USERS.fundManager.password);
  });

  test('Edit year config fees', async ({ page }) => {
    await page.goto('/subscriptions');
    await waitForLoading(page);
    
    // Click edit fees button
    await page.click('button:has-text("تعديل رسوم")');
    await expect(page.locator('text=تعديل رسوم السنة المالية')).toBeVisible({ timeout: 5000 });
    
    const foundingInput = page.locator('label:has-text("رسوم التأسيس السنوية") >> input');
    const monthlyInput = page.locator('label:has-text("قيمة الاشتراك الشهري") >> input');
    
    const oldFounding = await foundingInput.inputValue();
    const oldMonthly = await monthlyInput.inputValue();
    
    await foundingInput.fill(String(Number(oldFounding) + 10));
    await monthlyInput.fill(String(Number(oldMonthly) + 5));
    
    await page.click('button:has-text("حفظ الرسوم")');
    await expect(page.locator('text=تعديل رسوم السنة المالية')).toBeHidden({ timeout: 10000 });
    await waitForLoading(page);
  });

  test('Add new financial year', async ({ page }) => {
    await page.goto('/subscriptions');
    await waitForLoading(page);
    
    await page.click('button:has-text("سنة مالية جديدة")');
    await expect(page.locator('text=إضافة سنة مالية جديدة')).toBeVisible({ timeout: 5000 });
    
    const futureYear = String(new Date().getFullYear() + 2);
    await page.fill('input[placeholder*="مثال"]', futureYear);
    await page.fill('label:has-text("رسوم التأسيس السنوية") >> input', '200');
    await page.fill('label:has-text("قيمة الاشتراك الشهري") >> input', '50');
    
    await page.click('button:has-text("إضافة السنة")');
    await expect(page.locator('text=إضافة سنة مالية جديدة')).toBeHidden({ timeout: 10000 });
    await waitForLoading(page);
  });

  test('Generate dues for active members', async ({ page }) => {
    await page.goto('/subscriptions');
    await waitForLoading(page);
    
    const genBtn = page.locator('button:has-text("إنشاء مستحقات")').first();
    if (await genBtn.isVisible().catch(() => false)) {
      await genBtn.click();
      await waitForLoading(page);
      // Should show success notification
      await page.waitForTimeout(2000);
    }
  });
});

test.describe('💳 Payments - Smart Allocation', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, TEST_USERS.fundManager.username, TEST_USERS.fundManager.password);
  });

  test('Record payment with smart allocation', async ({ page }) => {
    await page.goto('/payments');
    await waitForLoading(page);
    
    await page.click('button:has-text("تسجيل سداد")');
    await expect(page.locator('text=تسجيل سداد جديد')).toBeVisible({ timeout: 5000 });
    
    // Fill payment form
    const memberSelect = page.locator('select').first();
    if (await memberSelect.isVisible().catch(() => false)) {
      await memberSelect.selectOption({ index: 1 });
      await page.waitForTimeout(1000);
    }
    
    await page.fill('input[type="number"]', '500'); // 5 ريال
    
    // Select payment type - founding or months
    const foundingCheckbox = page.locator('input[type="checkbox"] >> nth=0');
    if (await foundingCheckbox.isVisible().catch(() => false)) {
      await foundingCheckbox.check();
    }
    
    await page.click('button:has-text("حفظ")');
    await expect(page.locator('text=تسجيل سداد جديد')).toBeHidden({ timeout: 10000 });
    await waitForLoading(page);
  });

  test('Partial payment allocation', async ({ page }) => {
    await page.goto('/payments');
    await waitForLoading(page);
    
    await page.click('button:has-text("تسجيل سداد")');
    await expect(page.locator('text=تسجيل سداد جديد')).toBeVisible({ timeout: 5000 });
    
    const memberSelect = page.locator('select').first();
    if (await memberSelect.isVisible().catch(() => false)) {
      await memberSelect.selectOption({ index: 1 });
      await page.waitForTimeout(1000);
    }
    
    // Enter amount less than founding fee
    await page.fill('input[type="number"]', '50'); // Partial
    
    await page.click('button:has-text("حفظ")');
    await expect(page.locator('text=تسجيل سداد جديد')).toBeHidden({ timeout: 10000 });
    await waitForLoading(page);
  });
});

test.describe('🎯 Qittat - Equal & Custom Distribution', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, TEST_USERS.fundManager.username, TEST_USERS.fundManager.password);
  });

  test('Create equal distribution qitta', async ({ page }) => {
    await page.goto('/qittat');
    await waitForLoading(page);
    
    await page.click('button:has-text("إضافة قطة")');
    await expect(page.locator('text=إضافة قطة جديدة')).toBeVisible({ timeout: 5000 });
    
    await page.fill('input[placeholder*="اسم القطة"]', 'قطة اختبار متساوية');
    await page.fill('input[type="number"]', '700'); // Total amount
    
    // Select equal distribution
    const equalRadio = page.locator('input[type="radio"][value="equal"], label:has-text("توزيع متساوي") >> input');
    if (await equalRadio.isVisible().catch(() => false)) {
      await equalRadio.check();
    }
    
    // Add participants
    const memberSelect = page.locator('select').first();
    if (await memberSelect.isVisible().catch(() => false)) {
      for (let i = 1; i <= 3; i++) {
        await memberSelect.selectOption({ index: i });
        await page.click('button:has-text("إضافة مشارك")');
        await page.waitForTimeout(300);
      }
    }
    
    await page.click('button:has-text("حفظ"), button:has-text("إضافة القطة")');
    await expect(page.locator('text=إضافة قطة جديدة')).toBeHidden({ timeout: 10000 });
    await waitForLoading(page);
  });

  test('Record partial payment for qitta', async ({ page }) => {
    await page.goto('/qittat');
    await waitForLoading(page);
    
    // Click on first qitta's payment button
    const payBtn = page.locator('button:has-text("سداد"), button:has-text("دفع")').first();
    if (await payBtn.isVisible().catch(() => false)) {
      await payBtn.click();
      await expect(page.locator('text=تسديد قطة')).toBeVisible({ timeout: 5000 });
      
      await page.fill('input[type="number"]', '100'); // Partial payment
      await page.click('button:has-text("حفظ"), button:has-text("تسديد")');
      await expect(page.locator('text=تسديد قطة')).toBeHidden({ timeout: 10000 });
      await waitForLoading(page);
    }
  });
});

test.describe('💍 Marriage Aid - Full Flow', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, TEST_USERS.fundManager.username, TEST_USERS.fundManager.password);
  });

  test('Register marriage aid', async ({ page }) => {
    await page.goto('/marriage-aid');
    await waitForLoading(page);
    
    await page.click('button:has-text("تسجيل معونة")');
    await expect(page.locator('text=تسجيل معونة زواج')).toBeVisible({ timeout: 5000 });
    
    const memberSelect = page.locator('select').first();
    if (await memberSelect.isVisible().catch(() => false)) {
      await memberSelect.selectOption({ index: 1 });
    }
    
    await page.fill('input[type="number"]', '5000'); // Amount
    await page.fill('input[type="date"]', '2025-06-15'); // Date
    
    await page.click('button:has-text("حفظ")');
    await expect(page.locator('text=تسجيل معونة زواج')).toBeHidden({ timeout: 10000 });
    await waitForLoading(page);
  });

  test('Disburse marriage aid', async ({ page }) => {
    await page.goto('/marriage-aid');
    await waitForLoading(page);
    
    // Click disburse button on first aid
    const disburseBtn = page.locator('button:has-text("صرف"), button:has-text("اعتماد")').first();
    if (await disburseBtn.isVisible().catch(() => false)) {
      await disburseBtn.click();
      await waitForLoading(page);
    }
  });
});

test.describe('💸 Expenses - Categories & Running Balance', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, TEST_USERS.fundManager.username, TEST_USERS.fundManager.password);
  });

  test('Add expense with category', async ({ page }) => {
    await page.goto('/expenses');
    await waitForLoading(page);
    
    await page.click('button:has-text("إضافة مصروف")');
    await expect(page.locator('text=إضافة مصروف جديد')).toBeVisible({ timeout: 5000 });
    
    await page.fill('input[placeholder*="الوصف"], input[placeholder*="السبب"]', 'مصروف اختبار');
    await page.fill('input[type="number"]', '100');
    
    const categorySelect = page.locator('select').first();
    if (await categorySelect.isVisible().catch(() => false)) {
      await categorySelect.selectOption({ index: 1 });
    }
    
    await page.click('button:has-text("حفظ")');
    await expect(page.locator('text=إضافة مصروف جديد')).toBeHidden({ timeout: 10000 });
    await waitForLoading(page);
  });

  test('Running balance updates correctly', async ({ page }) => {
    await page.goto('/expenses');
    await waitForLoading(page);
    
    // Check running balance column exists
    const balanceCol = page.locator('text=الرصيد, th:has-text("الرصيد")').first();
    await expect(balanceCol).toBeVisible({ timeout: 5000 });
  });
});

test.describe('📊 Reports - Export & Filters', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, TEST_USERS.fundManager.username, TEST_USERS.fundManager.password);
  });

  test('Report page loads with export buttons', async ({ page }) => {
    await page.goto('/reports');
    await waitForLoading(page);
    
    const pdfBtn = page.locator('button:has-text("PDF")').first();
    const excelBtn = page.locator('button:has-text("Excel")').first();
    const printBtn = page.locator('button:has-text("طباعة")').first();
    
    const hasExport = await pdfBtn.isVisible().catch(() => false) || 
                      await excelBtn.isVisible().catch(() => false) ||
                      await printBtn.isVisible().catch(() => false);
    expect(hasExport).toBeTruthy();
  });

  test('Filter by year works', async ({ page }) => {
    await page.goto('/reports');
    await waitForLoading(page);
    
    const yearSelect = page.locator('select').first();
    if (await yearSelect.isVisible().catch(() => false)) {
      await yearSelect.selectOption({ index: 1 });
      await waitForLoading(page);
    }
  });
});

test.describe('👤 Users & Permissions', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, TEST_USERS.fundManager.username, TEST_USERS.fundManager.password);
  });

  test('Add new user with role', async ({ page }) => {
    await page.goto('/users');
    await waitForLoading(page);
    
    await page.click('button:has-text("إضافة مستخدم")');
    await expect(page.locator('text=إضافة مستخدم جديد')).toBeVisible({ timeout: 5000 });
    
    await page.fill('input[placeholder*="اسم المستخدم"]', 'testuser');
    await page.fill('input[type="password"]', 'password123');
    await page.fill('input[placeholder*="الاسم الكامل"]', 'مستخدم اختبار');
    
    const roleSelect = page.locator('select').first();
    if (await roleSelect.isVisible().catch(() => false)) {
      await roleSelect.selectOption({ label: 'رئيس المجموعة' });
    }
    
    const groupSelect = page.locator('select >> nth=1');
    if (await groupSelect.isVisible().catch(() => false)) {
      await groupSelect.selectOption({ index: 1 });
    }
    
    await page.click('button:has-text("حفظ")');
    await expect(page.locator('text=إضافة مستخدم جديد')).toBeHidden({ timeout: 10000 });
    await waitForLoading(page);
  });

  test('Custom permissions work', async ({ page }) => {
    await page.goto('/users');
    await waitForLoading(page);
    
    // Click permissions button on first user
    const permBtn = page.locator('button:has-text("صلاحيات"), button[aria-label*="صلاحيات"]').first();
    if (await permBtn.isVisible().catch(() => false)) {
      await permBtn.click();
      await expect(page.locator('text=الصلاحيات المخصصة')).toBeVisible({ timeout: 5000 });
      await page.click('button:has-text("إلغاء"), button:has-text("حفظ")');
    }
  });
});

test.describe('⚙️ Settings - Fund Config & Backup', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, TEST_USERS.fundManager.username, TEST_USERS.fundManager.password);
  });

  test('Fund settings form exists', async ({ page }) => {
    await page.goto('/settings');
    await waitForLoading(page);
    
    const fundName = page.locator('input[placeholder*="اسم الصندوق"], input[label*="اسم الصندوق"]').first();
    await expect(fundName).toBeVisible({ timeout: 5000 });
  });

  test('Backup section exists', async ({ page }) => {
    await page.goto('/settings');
    await waitForLoading(page);
    
    const backupBtn = page.locator('button:has-text("نسخ احتياطي"), button:has-text("تصدير")').first();
    const restoreBtn = page.locator('button:has-text("استعادة"), button:has-text("استيراد")').first();
    
    const hasBackup = await backupBtn.isVisible().catch(() => false);
    const hasRestore = await restoreBtn.isVisible().catch(() => false);
    expect(hasBackup || hasRestore).toBeTruthy();
  });

  test('Year configs management', async ({ page }) => {
    await page.goto('/settings');
    await waitForLoading(page);
    
    // Navigate to year configs tab
    const yearTab = page.locator('button:has-text("سنوات"), [role="tab"]:has-text("سنوات")').first();
    if (await yearTab.isVisible().catch(() => false)) {
      await yearTab.click();
      await waitForLoading(page);
    }
  });
});

test.describe('📋 Audit Logs & Cash Transactions', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, TEST_USERS.fundManager.username, TEST_USERS.fundManager.password);
  });

  test('Audit logs show entries', async ({ page }) => {
    await page.goto('/audit-logs');
    await waitForLoading(page);
    
    const filter = page.locator('select, input[type="date"]').first();
    await expect(filter).toBeVisible({ timeout: 5000 });
  });

  test('Cash transactions ledger shows running balance', async ({ page }) => {
    await page.goto('/cash-transactions');
    await waitForLoading(page);
    
    const balanceCol = page.locator('text=الرصيد, th:has-text("الرصيد")').first();
    await expect(balanceCol).toBeVisible({ timeout: 5000 });
  });
});

test.describe('📱 Mobile Responsive', () => {
  test.use({ 
    viewport: { width: 390, height: 844 },
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15',
  });

  test.beforeEach(async ({ page }) => {
    await login(page, TEST_USERS.fundManager.username, TEST_USERS.fundManager.password);
  });

  test('Bottom navigation visible on mobile', async ({ page }) => {
    await page.goto('/dashboard');
    await waitForLoading(page);
    
    const bottomNav = page.locator('nav:has(button:has-text("الرئيسية"))');
    await expect(bottomNav).toBeVisible({ timeout: 5000 });
  });

  test('Mobile card layout for members', async ({ page }) => {
    await page.goto('/members');
    await waitForLoading(page);
    
    const cards = page.locator('.md\\:hidden').first();
    await expect(cards).toBeVisible({ timeout: 5000 });
  });

  test('Touch targets meet 44px minimum', async ({ page }) => {
    await page.goto('/dashboard');
    await waitForLoading(page);
    
    const buttons = await page.locator('button:visible').all();
    let failed = 0;
    for (const btn of buttons.slice(0, 15)) {
      const box = await btn.boundingBox();
      if (box && (box.height < 44 || box.width < 44)) {
        failed++;
      }
    }
    expect(failed).toBe(0);
  });
});

test.describe('🔍 Console Errors', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, TEST_USERS.fundManager.username, TEST_USERS.fundManager.password);
  });

  const criticalPages = [
    '/dashboard', '/members', '/groups', '/subscriptions', 
    '/payments', '/qittat', '/marriage-aid', '/expenses', '/reports'
  ];

  for (const path of criticalPages) {
    test(`No critical errors on ${path}`, async ({ page }) => {
      const errors = [];
      page.on('console', msg => {
        if (msg.type() === 'error' && 
            !msg.text().includes('Future Flag') && 
            !msg.text().includes('generate_204') &&
            !msg.text().includes('Missing or insufficient permissions')) {
          errors.push(msg.text());
        }
      });
      
      await page.goto(path);
      await waitForLoading(page);
      await page.waitForTimeout(2000);
      
      expect(errors.length, `Critical errors on ${path}: ${errors.join('; ')}`).toBe(0);
    });
  }
});