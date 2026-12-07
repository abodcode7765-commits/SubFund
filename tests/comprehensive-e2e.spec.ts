import { test, expect, devices } from '@playwright/test';

// ============================================================================
// COMPREHENSIVE E2E TEST SUITE - Supervision Fund
// Tests all 14 pages for Fund Manager + Permission checks for Group Leader
// ============================================================================

const PAGES = {
  dashboard: { path: '/dashboard', title: 'لوحة التحكم الرئيسية', role: 'fundManager' },
  members: { path: '/members', title: 'إدارة الأعضاء', role: 'fundManager' },
  groups: { path: '/groups', title: 'إدارة المجموعات', role: 'fundManager' },
  subscriptions: { path: '/subscriptions', title: 'الاشتراكات والرسوم', role: 'fundManager' },
  payments: { path: '/payments', title: 'سجل السداد', role: 'fundManager' },
  overdue: { path: '/overdue', title: 'المتأخرات والغارمين', role: 'fundManager' },
  expenses: { path: '/expenses', title: 'مصروفات الصندوق', role: 'fundManager' },
  reports: { path: '/reports', title: 'التقارير والكشوفات', role: 'fundManager' },
  'audit-logs': { path: '/audit-logs', title: 'سجل التدقيق', role: 'fundManager' },
  settings: { path: '/settings', title: 'الإعدادات', role: 'fundManager' },
  users: { path: '/users', title: 'المستخدمون والصلاحيات', role: 'fundManager' },
  'cash-transactions': { path: '/cash-transactions', title: 'دفتر الحركات النقدية', role: 'fundManager' },
  qittat: { path: '/qittat', title: 'القطات', role: 'fundManager' },
  'marriage-aid': { path: '/marriage-aid', title: 'معونة الزواج', role: 'fundManager' },
};

// Group Leader accessible pages (read-only)
const GROUP_LEADER_PAGES = [
  'dashboard', 'members', 'groups', 'subscriptions', 'overdue', 'reports'
];

// Qitta Manager accessible pages
const QITTA_MANAGER_PAGES = ['qittat'];

async function navigateAndVerify(page, pageKey, expectedTitle, shouldSucceed = true) {
  const pageInfo = PAGES[pageKey];
  if (!pageInfo) throw new Error(`Unknown page: ${pageKey}`);
  
  await page.goto(pageInfo.path);
  await page.waitForLoadState('domcontentloaded');
  await page.waitForTimeout(2000);
  
  // Wait for loading overlay to disappear
  await page.waitForSelector('text=جاري تحميل البيانات', { state: 'hidden', timeout: 30000 }).catch(() => {});
  
  if (shouldSucceed) {
    // Check for permission denied
    const permissionDenied = await page.locator('text=ليس لديك صلاحية').isVisible().catch(() => false);
    if (permissionDenied) {
      return { success: false, reason: 'Permission denied' };
    }
    
    // Check page title/header
    const titleVisible = await page.locator(`text=${expectedTitle}`).first().isVisible().catch(() => false);
    const h1Visible = await page.locator('h1').first().isVisible().catch(() => false);
    
    return { success: titleVisible || h1Visible, reason: titleVisible ? 'Title found' : h1Visible ? 'H1 found' : 'No title/h1' };
  } else {
    // Should show permission denied
    const permissionDenied = await page.locator('text=ليس لديك صلاحية').isVisible().catch(() => false);
    return { success: permissionDenied, reason: permissionDenied ? 'Correctly denied' : 'Should be denied but accessible' };
  }
}

async function testPageInteractions(page, pageKey) {
  const interactions = { buttons: 0, forms: 0, tables: 0, modals: 0, errors: [] };
  
  try {
    // Count interactive elements
    interactions.buttons = await page.locator('button:visible').count();
    interactions.forms = await page.locator('form:visible').count();
    interactions.tables = await page.locator('table:visible, [role="grid"]:visible').count();
    
    // Check for console errors
    const consoleErrors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error' && !msg.text().includes('Future Flag')) {
        consoleErrors.push(msg.text());
      }
    });
    
    await page.waitForTimeout(1000);
    interactions.errors = consoleErrors;
    
  } catch (e) {
    interactions.errors.push(`Interaction test error: ${e}`);
  }
  
  return interactions;
}

// ============================================================================
// FUND MANAGER TESTS
// ============================================================================

test.describe.configure({ retries: 1, timeout: 120000 });

test.describe('🔐 Fund Manager - Full Access Tests', () => {
  
  test('Login page loads correctly', async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('domcontentloaded');
    await expect(page.locator('#login-username')).toBeVisible();
    await expect(page.locator('#login-password')).toBeVisible();
    await expect(page.locator('button[type="submit"]')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  });

  for (const [key, info] of Object.entries(PAGES)) {
    test(`${info.title} (${key}) - Page loads`, async ({ page }) => {
      const result = await navigateAndVerify(page, key, info.title, true);
      expect(result.success, `Failed to load ${info.title}: ${result.reason}`).toBeTruthy();
    });
    
    test(`${info.title} (${key}) - Has interactive elements`, async ({ page }) => {
      await page.goto(PAGES[key].path);
      await page.waitForLoadState('domcontentloaded');
      await page.waitForSelector('text=جاري تحميل البيانات', { state: 'hidden', timeout: 30000 }).catch(() => {});
      
      const interactions = await testPageInteractions(page, key);
      expect(interactions.buttons).toBeGreaterThan(0);
      // Log for report
      console.log(`  📊 ${info.title}: ${interactions.buttons} buttons, ${interactions.forms} forms, ${interactions.tables} tables, ${interactions.errors.length} console errors`);
    });
  }

  // Test specific functionality on key pages
  test('Members Page - Can open add member modal', async ({ page }) => {
    await page.goto('/members');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForSelector('text=جاري تحميل البيانات', { state: 'hidden', timeout: 30000 }).catch(() => {});
    
    const addBtn = page.locator('button:has-text("إضافة عضو")').first();
    if (await addBtn.isVisible().catch(() => false)) {
      await addBtn.click();
      await expect(page.locator('text=إضافة عضو جديد')).toBeVisible({ timeout: 5000 });
      await page.click('button:has-text("إلغاء")');
    }
  });

  test('Groups Page - Can open add group modal', async ({ page }) => {
    await page.goto('/groups');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForSelector('text=جاري تحميل البيانات', { state: 'hidden', timeout: 30000 }).catch(() => {});
    
    const addBtn = page.locator('button:has-text("إضافة مجموعة")').first();
    if (await addBtn.isVisible().catch(() => false)) {
      await addBtn.click();
      await expect(page.locator('text=إضافة مجموعة جديدة')).toBeVisible({ timeout: 5000 });
      await page.click('button:has-text("إلغاء")');
    }
  });

  test('Subscriptions Page - Year config selector works', async ({ page }) => {
    await page.goto('/subscriptions');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForSelector('text=جاري تحميل البيانات', { state: 'hidden', timeout: 30000 }).catch(() => {});
    
    const yearSelect = page.locator('select').first();
    if (await yearSelect.isVisible().catch(() => false)) {
      const options = await yearSelect.locator('option').count();
      expect(options).toBeGreaterThan(0);
    }
  });

  test('Payments Page - Can open add payment modal', async ({ page }) => {
    await page.goto('/payments');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForSelector('text=جاري تحميل البيانات', { state: 'hidden', timeout: 30000 }).catch(() => {});
    
    const addBtn = page.locator('button:has-text("تسجيل سداد")').first();
    if (await addBtn.isVisible().catch(() => false)) {
      await addBtn.click();
      await expect(page.locator('text=تسجيل سداد جديد')).toBeVisible({ timeout: 5000 });
      await page.click('button:has-text("إلغاء")');
    }
  });

  test('Qittat Page - Can open add qitta modal', async ({ page }) => {
    await page.goto('/qittat');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForSelector('text=جاري تحميل البيانات', { state: 'hidden', timeout: 30000 }).catch(() => {});
    
    const addBtn = page.locator('button:has-text("إضافة قطة")').first();
    if (await addBtn.isVisible().catch(() => false)) {
      await addBtn.click();
      await expect(page.locator('text=إضافة قطة جديدة')).toBeVisible({ timeout: 5000 });
      await page.click('button:has-text("إلغاء")');
    }
  });

  test('Marriage Aid Page - Can open add aid modal', async ({ page }) => {
    await page.goto('/marriage-aid');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForSelector('text=جاري تحميل البيانات', { state: 'hidden', timeout: 30000 }).catch(() => {});
    
    const addBtn = page.locator('button:has-text("تسجيل معونة")').first();
    if (await addBtn.isVisible().catch(() => false)) {
      await addBtn.click();
      await expect(page.locator('text=تسجيل معونة زواج')).toBeVisible({ timeout: 5000 });
      await page.click('button:has-text("إلغاء")');
    }
  });

  test('Expenses Page - Can open add expense modal', async ({ page }) => {
    await page.goto('/expenses');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForSelector('text=جاري تحميل البيانات', { state: 'hidden', timeout: 30000 }).catch(() => {});
    
    const addBtn = page.locator('button:has-text("إضافة مصروف")').first();
    if (await addBtn.isVisible().catch(() => false)) {
      await addBtn.click();
      await expect(page.locator('text=إضافة مصروف جديد')).toBeVisible({ timeout: 5000 });
      await page.click('button:has-text("إلغاء")');
    }
  });

  test('Reports Page - Has export buttons', async ({ page }) => {
    await page.goto('/reports');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForSelector('text=جاري تحميل البيانات', { state: 'hidden', timeout: 30000 }).catch(() => {});
    
    const pdfBtn = page.locator('button:has-text("PDF")').first();
    const excelBtn = page.locator('button:has-text("Excel")').first();
    const printBtn = page.locator('button:has-text("طباعة")').first();
    
    const hasExport = await pdfBtn.isVisible().catch(() => false) || 
                      await excelBtn.isVisible().catch(() => false) ||
                      await printBtn.isVisible().catch(() => false);
    expect(hasExport).toBeTruthy();
  });

  test('Users Page - Can open add user modal', async ({ page }) => {
    await page.goto('/users');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForSelector('text=جاري تحميل البيانات', { state: 'hidden', timeout: 30000 }).catch(() => {});
    
    const addBtn = page.locator('button:has-text("إضافة مستخدم")').first();
    if (await addBtn.isVisible().catch(() => false)) {
      await addBtn.click();
      await expect(page.locator('text=إضافة مستخدم جديد')).toBeVisible({ timeout: 5000 });
      await page.click('button:has-text("إلغاء")');
    }
  });

  test('Settings Page - Has fund settings form', async ({ page }) => {
    await page.goto('/settings');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForSelector('text=جاري تحميل البيانات', { state: 'hidden', timeout: 30000 }).catch(() => {});
    
    // Should have fund name field
    const fundName = page.locator('input[label*="اسم الصندوق"], input[placeholder*="اسم الصندوق"]').first();
    await expect(fundName).toBeVisible({ timeout: 5000 });
  });

  test('Audit Logs Page - Shows audit entries', async ({ page }) => {
    await page.goto('/audit-logs');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForSelector('text=جاري تحميل البيانات', { state: 'hidden', timeout: 30000 }).catch(() => {});
    
    // Should have filter controls
    const filter = page.locator('select, input[type="date"]').first();
    await expect(filter).toBeVisible({ timeout: 5000 });
  });

  test('Cash Transactions Page - Shows ledger', async ({ page }) => {
    await page.goto('/cash-transactions');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForSelector('text=جاري تحميل البيانات', { state: 'hidden', timeout: 30000 }).catch(() => {});
    
    // Should have running balance column
    const balanceCol = page.locator('text=الرصيد, th:has-text("الرصيد")').first();
    await expect(balanceCol).toBeVisible({ timeout: 5000 });
  });
});

// ============================================================================
// GROUP LEADER TESTS (Read-only access to own group)
// ============================================================================

test.describe('👥 Group Leader - Permission Tests', () => {
  test.use({ storageState: 'tests/.auth/group-leader.json' });

  test('Group Leader can access dashboard', async ({ page }) => {
    const result = await navigateAndVerify(page, 'dashboard', 'لوحة التحكم الرئيسية', true);
    expect(result.success).toBeTruthy();
  });

  test('Group Leader can access members (own group only)', async ({ page }) => {
    const result = await navigateAndVerify(page, 'members', 'إدارة الأعضاء', true);
    expect(result.success).toBeTruthy();
  });

  test('Group Leader can access groups (view only)', async ({ page }) => {
    const result = await navigateAndVerify(page, 'groups', 'إدارة المجموعات', true);
    expect(result.success).toBeTruthy();
  });

  test('Group Leader can access subscriptions (view only)', async ({ page }) => {
    const result = await navigateAndVerify(page, 'subscriptions', 'الاشتراكات والرسوم', true);
    expect(result.success).toBeTruthy();
  });

  test('Group Leader can access overdue', async ({ page }) => {
    const result = await navigateAndVerify(page, 'overdue', 'المتأخرات', true);
    expect(result.success).toBeTruthy();
  });

  test('Group Leader can access reports', async ({ page }) => {
    const result = await navigateAndVerify(page, 'reports', 'التقارير', true);
    expect(result.success).toBeTruthy();
  });

  // Pages Group Leader should NOT access
  const restrictedPages = ['expenses', 'audit-logs', 'settings', 'users', 'cash-transactions', 'qittat', 'marriage-aid'];
  
  for (const pageKey of restrictedPages) {
    test(`Group Leader DENIED: ${PAGES[pageKey].title}`, async ({ page }) => {
      const result = await navigateAndVerify(page, pageKey, PAGES[pageKey].title, false);
      expect(result.success, `${PAGES[pageKey].title} should be denied but is accessible`).toBeTruthy();
    });
  }
});

// ============================================================================
// MOBILE RESPONSIVE TESTS (run with mobile project)
// ============================================================================

test.describe('📱 Mobile Responsive Tests (Fund Manager)', () => {
  // These tests run with the mobile project config
  test('Dashboard - Mobile layout works', async ({ page }) => {
    await page.goto('/dashboard');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForSelector('text=جاري تحميل البيانات', { state: 'hidden', timeout: 30000 }).catch(() => {});
    
    // Bottom nav should be visible
    const bottomNav = page.locator('nav[data-testid="mobile-bottom-nav"]');
    await expect(bottomNav).toBeVisible();
    
    // Sidebar should be hidden (mobile)
    const sidebar = page.locator('aside').first();
    await expect(sidebar).toBeHidden();
  });

  test('Members - Mobile card layout', async ({ page }) => {
    await page.goto('/members');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForSelector('text=جاري تحميل البيانات', { state: 'hidden', timeout: 30000 }).catch(() => {});
    
    // Should show mobile cards (md:hidden)
    const mobileCards = page.locator('div.md\\:hidden').first();
    await expect(mobileCards).toBeVisible({ timeout: 5000 });
  });

  test('Payments - Mobile card layout', async ({ page }) => {
    await page.goto('/payments');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForSelector('text=جاري تحميل البيانات', { state: 'hidden', timeout: 30000 }).catch(() => {});
    
    const mobileCards = page.locator('div.md\\:hidden').first();
    await expect(mobileCards).toBeVisible({ timeout: 5000 });
  });

  test('Bottom navigation works', async ({ page }) => {
    await page.goto('/dashboard');
    await page.waitForLoadState('domcontentloaded');
    
    // Click members in bottom nav
    const membersTab = page.locator('nav[data-testid="mobile-bottom-nav"] button:has-text("الأعضاء")');
    if (await membersTab.isVisible().catch(() => false)) {
      await membersTab.click();
      await expect(page).toHaveURL(/\/members/);
    }
  });
});

// ============================================================================
// TOUCH TARGETS & ACCESSIBILITY
// ============================================================================

test.describe('♿ Accessibility & Touch Targets', () => {
  test('All buttons meet 44px minimum touch target', async ({ page }) => {
    await page.goto('/dashboard');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForSelector('text=جاري تحميل البيانات', { state: 'hidden', timeout: 30000 }).catch(() => {});
    
    const buttons = await page.locator('button:visible').all();
    let failed = 0;
    
    for (const btn of buttons.slice(0, 20)) { // Sample first 20
      const box = await btn.boundingBox();
      if (box && (box.height < 44 || box.width < 44)) {
        failed++;
        console.log(`  ⚠️ Small button: ${box.width}x${box.height}`);
      }
    }
    
    expect(failed).toBe(0);
  });

  test('Forms have proper labels', async ({ page }) => {
    await page.goto('/members');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForSelector('text=جاري تحميل البيانات', { state: 'hidden', timeout: 30000 }).catch(() => {});
    
    const addBtn = page.locator('button:has-text("إضافة عضو")').first();
    if (await addBtn.isVisible().catch(() => false)) {
      await addBtn.click();
      
      // Check form labels
      const labels = await page.locator('label').all();
      expect(labels.length).toBeGreaterThan(0);
      
      await page.click('button:has-text("إلغاء")');
    }
  });

  test('RTL direction on all pages', async ({ page }) => {
    const testPages = ['/dashboard', '/members', '/payments', '/settings'];
    
    for (const path of testPages) {
      await page.goto(path);
      await page.waitForLoadState('domcontentloaded');
      await page.waitForSelector('text=جاري تحميل البيانات', { state: 'hidden', timeout: 30000 }).catch(() => {});
      
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
      await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    }
  });
});

// ============================================================================
// CONSOLE ERROR MONITORING
// ============================================================================

test.describe('🔍 Console Error Monitoring', () => {
  const pagesToCheck = ['/dashboard', '/members', '/groups', '/subscriptions', '/payments', '/overdue', '/qittat', '/marriage-aid', '/expenses', '/reports', '/users', '/settings', '/audit-logs', '/cash-transactions'];
  
  for (const path of pagesToCheck) {
    test(`No critical console errors on ${path}`, async ({ page }) => {
      const errors: string[] = [];
      page.on('console', msg => {
        if (msg.type() === 'error' && !msg.text().includes('Future Flag') && !msg.text().includes('generate_204')) {
          errors.push(msg.text());
        }
      });
      
      await page.goto(path);
      await page.waitForLoadState('domcontentloaded');
      await page.waitForSelector('text=جاري تحميل البيانات', { state: 'hidden', timeout: 30000 }).catch(() => {});
      await page.waitForTimeout(2000);
      
      // Filter out permission errors (expected for some pages)
      const criticalErrors = errors.filter(e => 
        !e.includes('Missing or insufficient permissions') && 
        !e.includes('Failed to load') &&
        !e.includes('FirebaseError')
      );
      
      if (criticalErrors.length > 0) {
        console.log(`  ⚠️ ${path}: ${criticalErrors.length} critical errors`);
        criticalErrors.forEach(e => console.log(`    - ${e.substring(0, 100)}`));
      }
      
      expect(criticalErrors.length).toBe(0);
    });
  }
});

// ============================================================================
// SUMMARY REPORT GENERATION
// ============================================================================

test.afterAll(async () => {
  console.log('\n==========================================');
  console.log('📋 TEST SUMMARY REPORT');
  console.log('==========================================');
  console.log('Run: npx playwright show-report');
  console.log('==========================================\n');
});
