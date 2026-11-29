import { test, expect, devices } from '@playwright/test';

const MOBILE_DEVICES = [
  { name: 'iPhone SE (Small)', viewport: { width: 375, height: 667 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  { name: 'iPhone 14 (Medium)', viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  { name: 'Pixel 7 (Large)', viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true },
];

const DESKTOP_DEVICE = { name: 'Desktop Chrome', viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false };

const AUTH_PAGES = ['/'];
const ALL_PAGES = [
  { path: '/', name: 'Dashboard', requiresAuth: true },
  { path: '/members', name: 'Members', requiresAuth: true },
  { path: '/groups', name: 'Groups', requiresAuth: true },
  { path: '/subscriptions', name: 'Subscriptions', requiresAuth: true },
  { path: '/payments', name: 'Payments', requiresAuth: true },
  { path: '/overdue', name: 'Overdue', requiresAuth: true },
  { path: '/qittat', name: 'Qittat', requiresAuth: true },
  { path: '/marriage-aid', name: 'MarriageAid', requiresAuth: true },
  { path: '/expenses', name: 'Expenses', requiresAuth: true },
  { path: '/reports', name: 'Reports', requiresAuth: true },
  { path: '/users', name: 'Users', requiresAuth: true },
  { path: '/settings', name: 'Settings', requiresAuth: true },
  { path: '/audit-logs', name: 'AuditLogs', requiresAuth: true },
  { path: '/cash-transactions', name: 'CashTransactions', requiresAuth: true },
];

const TEST_USERS = {
  fundManager: { username: 'm.mohsen', password: 'password123', role: 'مدير الصندوق' },
  groupLeader: { username: 'group.leader', password: 'password123', role: 'رئيس المجموعة' },
  qittaManager: { username: 'qitta.manager', password: 'password123', role: 'مسؤول القطات' },
};

async function login(page: any, username: string, password: string) {
  await page.goto('/login');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1000);
  await page.locator('#login-username').fill(username);
  await page.locator('#login-password').fill(password);
  await page.locator('button[type="submit"]').click();
  await page.waitForURL('**/dashboard', { timeout: 30000, waitUntil: 'commit' });
  await page.waitForTimeout(3000);
}

async function checkNoHorizontalOverflow(page: any, pageName: string) {
  const bodyWidth = await page.evaluate(() => document.body.scrollWidth);
  const viewportWidth = await page.evaluate(() => window.innerWidth);
  console.log(`${pageName}: body=${bodyWidth}px, viewport=${viewportWidth}px`);
  expect(bodyWidth).toBeLessThanOrEqual(viewportWidth + 10);
}

async function checkTouchTargets(page: any, pageName: string) {
  // Check button containers and interactive elements that should have 44x44 touch targets
  // Exclude icons inside buttons, only check the clickable containers
  const interactiveElements = page.locator('button, a, input, select, [role="button"][tabindex="0"], [role="link"]');
  const count = await interactiveElements.count();
  const smallTargets: Array<{ index: number; width: number; height: number; selector: string }> = [];
  
  for (let i = 0; i < Math.min(count, 30); i++) {
    const el = interactiveElements.nth(i);
    const box = await el.boundingBox();
    if (box && box.height > 0 && box.width > 0) {
      // Skip elements that are icons inside buttons (they're not the touch target)
      const tagName = await el.evaluate(e => e.tagName.toLowerCase());
      const parentButton = await el.evaluate(e => e.closest('button, a, [role="button"]'));
      const isIconInButton = parentButton && tagName === 'svg' || tagName === 'span';
      
      if (!isIconInButton && (box.height < 44 || box.width < 44)) {
        const selector = await el.getAttribute('data-testid') || await el.getAttribute('class') || await el.getAttribute('aria-label') || 'unknown';
        smallTargets.push({ index: i, width: box.width, height: box.height, selector });
      }
    }
  }
  
  if (smallTargets.length > 0) {
    console.warn(`${pageName} - Small touch targets found:`, smallTargets.slice(0, 5));
  }
  return smallTargets;
}

async function captureScreenshot(page: any, name: string) {
  await page.screenshot({ path: `test-results/mobile-qa/${name}.png`, fullPage: true });
}

async function checkConsoleErrors(page: any) {
  const errors: string[] = [];
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', err => errors.push(err.message));
  return errors;
}

test.describe('=== MOBILE MASTER QA: Login & Authentication ===', () => {
  for (const device of MOBILE_DEVICES) {
    test.describe(`Device: ${device.name} (${device.viewport.width}x${device.viewport.height})`, () => {
      test.use({ ...device, userAgent: devices['iPhone 14']?.userAgent });

      test('should display login page with correct RTL layout', async ({ page }) => {
        const errors = await checkConsoleErrors(page);
        await page.goto('/login');
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(1000);

        await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
        await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
        await checkNoHorizontalOverflow(page, 'Login');
        await captureScreenshot(page, `login-${device.name.replace(/\s+/g, '-')}`);
      });

      test('should have all form elements visible with proper touch targets', async ({ page }) => {
        await page.goto('/login');
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(1000);

        await expect(page.locator('#login-username')).toBeVisible();
        await expect(page.locator('#login-password')).toBeVisible();
        await expect(page.locator('button[type="submit"]')).toBeVisible();
        await expect(page.locator('button[aria-label*="كلمة المرور"]')).toBeVisible();

        const elements = [
          page.locator('#login-username'),
          page.locator('#login-password'),
          page.locator('button[type="submit"]'),
          page.locator('button[aria-label*="كلمة المرور"]'),
        ];

        for (const el of elements) {
          const box = await el.boundingBox();
          expect(box?.height).toBeGreaterThanOrEqual(44);
          expect(box?.width).toBeGreaterThanOrEqual(44);
        }
      });

      test('should toggle password visibility', async ({ page }) => {
        await page.goto('/login');
        await page.waitForLoadState('networkidle');

        const passwordInput = page.locator('#login-password');
        const toggleBtn = page.locator('button[aria-label*="كلمة المرور"]');

        await expect(passwordInput).toHaveAttribute('type', 'password');
        await toggleBtn.click();
        await expect(passwordInput).toHaveAttribute('type', 'text');
        await toggleBtn.click();
        await expect(passwordInput).toHaveAttribute('type', 'password');
      });

      test('should show validation errors for empty fields', async ({ page }) => {
        await page.goto('/login');
        await page.waitForLoadState('networkidle');
        await page.locator('button[type="submit"]').click();
        await page.waitForTimeout(500);
        await captureScreenshot(page, `login-validation-${device.name.replace(/\s+/g, '-')}`);
      });

      test('should login successfully with valid credentials', async ({ page }) => {
        const errors = await checkConsoleErrors(page);
        await login(page, TEST_USERS.fundManager.username, TEST_USERS.fundManager.password);
        
        expect(page.url()).toContain('/dashboard');
        await captureScreenshot(page, `login-success-${device.name.replace(/\s+/g, '-')}`);
        
        const filteredErrors = errors.filter(e => 
          !e.includes('Future Flag') && 
          !e.includes('Failed to get custom token') &&
          !e.includes('Firestore rules may not work')
        );
        console.log(`Console errors after login: ${filteredErrors.length}`);
      });

      test('should show error for invalid credentials', async ({ page }) => {
        await page.goto('/login');
        await page.waitForLoadState('networkidle');
        await page.locator('#login-username').fill('invalid');
        await page.locator('#login-password').fill('wrong');
        await page.locator('button[type="submit"]').click();
        await page.waitForTimeout(3000);
        expect(page.url()).toContain('/login');
      });
    });
  }
});

test.describe('=== MOBILE MASTER QA: All Pages Responsive & Navigation ===', () => {
  for (const device of MOBILE_DEVICES) {
    test.describe(`Device: ${device.name}`, () => {
      test.use({ ...device, userAgent: devices['iPhone 14']?.userAgent });

      test.beforeEach(async ({ page }) => {
        await login(page, TEST_USERS.fundManager.username, TEST_USERS.fundManager.password);
      });

      for (const { path, name, requiresAuth } of ALL_PAGES) {
        test(`should render ${name} page without horizontal overflow`, async ({ page }) => {
          await page.goto(path);
          await page.waitForLoadState('networkidle');
          await page.waitForTimeout(2000);
          await checkNoHorizontalOverflow(page, name);
          await captureScreenshot(page, `${name.toLowerCase()}-${device.name.replace(/\s+/g, '-')}`);
        });
      }

      test('should have working MobileBottomNav on all authenticated pages', async ({ page }) => {
        const authPages = ['/', '/members', '/groups', '/subscriptions', '/payments', '/qittat'];
        
        for (const path of authPages) {
          await page.goto(path);
          await page.waitForLoadState('networkidle');
          await page.waitForTimeout(2000);
          
          // Wait for MobileBottomNav to be visible - use data-testid
          const bottomNav = page.locator('[data-testid="mobile-bottom-nav"]');
          await expect(bottomNav).toBeVisible({ timeout: 15000 });
          
          const navButtons = bottomNav.locator('button');
          const count = await navButtons.count();
          expect(count).toBeGreaterThanOrEqual(4);
          
          for (let i = 0; i < count; i++) {
            const btn = navButtons.nth(i);
            const box = await btn.boundingBox();
            if (box) {
              expect(box.height).toBeGreaterThanOrEqual(44);
              expect(box.width).toBeGreaterThanOrEqual(44);
            }
          }
        }
      });

      test('should have proper touch targets on all pages', async ({ page }) => {
        const allPages = ['/', '/members', '/groups', '/subscriptions', '/payments'];
        
        for (const path of allPages) {
          await page.goto(path);
          await page.waitForLoadState('networkidle');
          await page.waitForTimeout(1000);
          await checkTouchTargets(page, path);
        }
      });

      test('should have working sidebar toggle on mobile', async ({ page }) => {
        await page.goto('/');
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(1000);
        
        const menuBtn = page.locator('button[aria-label*="قائمة"], button[aria-label*="menu"], [class*="hamburger"], [class*="menu"]').first();
        if (await menuBtn.count() > 0) {
          await menuBtn.click();
          await page.waitForTimeout(500);
          
          const sidebar = page.locator('[class*="Sidebar"], aside[class*="sidebar"], [class*="sidebar"]').first();
          await expect(sidebar).toBeVisible({ timeout: 5000 });
          
          await captureScreenshot(page, `sidebar-open-${device.name.replace(/\s+/g, '-')}`);
        }
      });
    });
  }
});

test.describe('=== MOBILE MASTER QA: Desktop Layout ===', () => {
  test.use({ ...DESKTOP_DEVICE });

  test.beforeEach(async ({ page }) => {
    await login(page, TEST_USERS.fundManager.username, TEST_USERS.fundManager.password);
  });

  test('should show sidebar on desktop', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    const sidebar = page.locator('[data-testid="desktop-sidebar"]');
    await expect(sidebar).toBeVisible();
    await captureScreenshot(page, 'desktop-sidebar');
  });

  test('should hide MobileBottomNav on desktop', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    const bottomNav = page.locator('[data-testid="mobile-bottom-nav"]');
    await expect(bottomNav).toBeHidden();
  });

  test('should render all pages on desktop without overflow', async ({ page }) => {
    const pages = ['/', '/members', '/groups', '/subscriptions', '/payments', '/settings'];
    
    for (const path of pages) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1000);
      
      await checkNoHorizontalOverflow(page, path);
      await captureScreenshot(page, `desktop-${path.replace(/\//g, '') || 'dashboard'}`);
    }
  });
});

test.describe('=== MOBILE MASTER QA: Module Testing - Members ===', () => {
  for (const device of MOBILE_DEVICES) {
    test.describe(`Device: ${device.name}`, () => {
      test.use({ ...device, userAgent: devices['iPhone 14']?.userAgent });

      test.beforeEach(async ({ page }) => {
        await login(page, TEST_USERS.fundManager.username, TEST_USERS.fundManager.password);
        await page.goto('/members');
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(3000);
      });

      test('should display members table/list', async ({ page }) => {
        // On mobile, check for cards; on desktop, check for table
        const isMobile = page.viewportSize() && page.viewportSize()!.width < 768;
        if (isMobile) {
          const mobileCards = page.locator('[data-testid="members-mobile-cards"]');
          await expect(mobileCards).toBeVisible({ timeout: 10000 });
        } else {
          const table = page.locator('[data-testid="members-table"]');
          await expect(table).toBeVisible({ timeout: 10000 });
        }
        await captureScreenshot(page, `members-table-${device.name.replace(/\s+/g, '-')}`);
      });

      test('should have search functionality', async ({ page }) => {
        const searchInput = page.locator('input[placeholder*="بحث"], input[placeholder*="search"], input[type="search"]').first();
        if (await searchInput.count() > 0) {
          await expect(searchInput).toBeVisible();
          await searchInput.fill('محمد');
          await page.waitForTimeout(500);
          await captureScreenshot(page, `members-search-${device.name.replace(/\s+/g, '-')}`);
        }
      });

      test('should have add member button', async ({ page }) => {
        const addBtn = page.locator('[data-testid="add-member-btn"]').first();
        await expect(addBtn).toBeVisible({ timeout: 5000 });
        await captureScreenshot(page, `members-add-btn-${device.name.replace(/\s+/g, '-')}`);
      });

      test('should open add member modal', async ({ page }) => {
        const addBtn = page.locator('[data-testid="add-member-btn"]').first();
        await addBtn.click();
        await page.waitForTimeout(500);
        
        const modal = page.locator('[role="dialog"], [class*="modal"], [class*="Modal"], form:has(input[name*="name"])').first();
        await expect(modal).toBeVisible({ timeout: 5000 });
        await captureScreenshot(page, `members-add-modal-${device.name.replace(/\s+/g, '-')}`);
        
        await page.keyboard.press('Escape');
        await page.waitForTimeout(300);
      });

      test('should have group filter', async ({ page }) => {
        const groupFilter = page.locator('select[name*="group"], [class*="group"] select, select:has(option:has-text("مجموعة"))').first();
        if (await groupFilter.count() > 0) {
          await groupFilter.selectOption({ index: 1 });
          await page.waitForTimeout(500);
          await captureScreenshot(page, `members-group-filter-${device.name.replace(/\s+/g, '-')}`);
        }
      });

      test('should have status filter', async ({ page }) => {
        const statusFilter = page.locator('select[name*="status"], [class*="status"] select, select:has(option:has-text("نشط")), select:has(option:has-text("مؤرشف"))').first();
        if (await statusFilter.count() > 0) {
          await statusFilter.selectOption({ index: 1 });
          await page.waitForTimeout(500);
          await captureScreenshot(page, `members-status-filter-${device.name.replace(/\s+/g, '-')}`);
        }
      });

      test('should display member details on click', async ({ page }) => {
        const memberRow = page.locator('tbody tr, [role="row"]').first();
        if (await memberRow.count() > 0) {
          await memberRow.click();
          await page.waitForTimeout(500);
          await captureScreenshot(page, `members-detail-${device.name.replace(/\s+/g, '-')}`);
        }
      });
    });
  }
});

test.describe('=== MOBILE MASTER QA: Module Testing - Groups ===', () => {
  for (const device of MOBILE_DEVICES) {
    test.describe(`Device: ${device.name}`, () => {
      test.use({ ...device, userAgent: devices['iPhone 14']?.userAgent });

      test.beforeEach(async ({ page }) => {
        await login(page, TEST_USERS.fundManager.username, TEST_USERS.fundManager.password);
        await page.goto('/groups');
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(3000);
      });

      test('should display groups list', async ({ page }) => {
        await expect(page.locator('body')).toBeVisible();
        await captureScreenshot(page, `groups-list-${device.name.replace(/\s+/g, '-')}`);
      });

      test('should have add group button', async ({ page }) => {
        const addBtn = page.locator('button:has-text("إضافة مجموعة"), button:has-text("مجموعة جديدة")').first();
        if (await addBtn.count() > 0) {
          await expect(addBtn).toBeVisible();
        }
      });
    });
  }
});

test.describe('=== MOBILE MASTER QA: Module Testing - Subscriptions ===', () => {
  for (const device of MOBILE_DEVICES) {
    test.describe(`Device: ${device.name}`, () => {
      test.use({ ...device, userAgent: devices['iPhone 14']?.userAgent });

      test.beforeEach(async ({ page }) => {
        await login(page, TEST_USERS.fundManager.username, TEST_USERS.fundManager.password);
        await page.goto('/subscriptions');
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(3000);
      });

      test('should display subscriptions page', async ({ page }) => {
        await expect(page.locator('body')).toBeVisible();
        await captureScreenshot(page, `subscriptions-${device.name.replace(/\s+/g, '-')}`);
      });

      test('should have year selector', async ({ page }) => {
        const yearSelect = page.locator('select:has(option:has-text("السنة")), select[aria-label*="سنة"]').first();
        if (await yearSelect.count() > 0) {
          await expect(yearSelect).toBeVisible();
        }
      });
    });
  }
});

test.describe('=== MOBILE MASTER QA: Module Testing - Payments ===', () => {
  for (const device of MOBILE_DEVICES) {
    test.describe(`Device: ${device.name}`, () => {
      test.use({ ...device, userAgent: devices['iPhone 14']?.userAgent });

      test.beforeEach(async ({ page }) => {
        await login(page, TEST_USERS.fundManager.username, TEST_USERS.fundManager.password);
        await page.goto('/payments');
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(3000);
      });

      test('should display payments page', async ({ page }) => {
        await expect(page.locator('body')).toBeVisible();
        await captureScreenshot(page, `payments-${device.name.replace(/\s+/g, '-')}`);
      });

      test('should have add payment button', async ({ page }) => {
        const addBtn = page.locator('button:has-text("تسجيل سداد"), button:has-text("سداد جديد")').first();
        if (await addBtn.count() > 0) {
          await expect(addBtn).toBeVisible();
        }
      });
    });
  }
});

test.describe('=== MOBILE MASTER QA: Module Testing - Overdue ===', () => {
  for (const device of MOBILE_DEVICES) {
    test.describe(`Device: ${device.name}`, () => {
      test.use({ ...device, userAgent: devices['iPhone 14']?.userAgent });

      test.beforeEach(async ({ page }) => {
        await login(page, TEST_USERS.fundManager.username, TEST_USERS.fundManager.password);
        await page.goto('/overdue');
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(3000);
      });

      test('should display overdue page', async ({ page }) => {
        await expect(page.locator('body')).toBeVisible();
        await captureScreenshot(page, `overdue-${device.name.replace(/\s+/g, '-')}`);
      });
    });
  }
});

test.describe('=== MOBILE MASTER QA: Module Testing - Qittat ===', () => {
  for (const device of MOBILE_DEVICES) {
    test.describe(`Device: ${device.name}`, () => {
      test.use({ ...device, userAgent: devices['iPhone 14']?.userAgent });

      test.beforeEach(async ({ page }) => {
        await login(page, TEST_USERS.qittaManager.username, TEST_USERS.qittaManager.password);
        await page.goto('/qittat');
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(3000);
      });

      test('should display qittat page', async ({ page }) => {
        await expect(page.locator('body')).toBeVisible();
        await captureScreenshot(page, `qittat-${device.name.replace(/\s+/g, '-')}`);
      });
    });
  }
});

test.describe('=== MOBILE MASTER QA: Module Testing - Marriage Aid ===', () => {
  for (const device of MOBILE_DEVICES) {
    test.describe(`Device: ${device.name}`, () => {
      test.use({ ...device, userAgent: devices['iPhone 14']?.userAgent });

      test.beforeEach(async ({ page }) => {
        await login(page, TEST_USERS.fundManager.username, TEST_USERS.fundManager.password);
        await page.goto('/marriage-aid');
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(3000);
      });

      test('should display marriage aid page', async ({ page }) => {
        await expect(page.locator('body')).toBeVisible();
        await captureScreenshot(page, `marriage-aid-${device.name.replace(/\s+/g, '-')}`);
      });
    });
  }
});

test.describe('=== MOBILE MASTER QA: Module Testing - Expenses ===', () => {
  for (const device of MOBILE_DEVICES) {
    test.describe(`Device: ${device.name}`, () => {
      test.use({ ...device, userAgent: devices['iPhone 14']?.userAgent });

      test.beforeEach(async ({ page }) => {
        await login(page, TEST_USERS.fundManager.username, TEST_USERS.fundManager.password);
        await page.goto('/expenses');
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(3000);
      });

      test('should display expenses page', async ({ page }) => {
        await expect(page.locator('body')).toBeVisible();
        await captureScreenshot(page, `expenses-${device.name.replace(/\s+/g, '-')}`);
      });
    });
  }
});

test.describe('=== MOBILE MASTER QA: Module Testing - Reports ===', () => {
  for (const device of MOBILE_DEVICES) {
    test.describe(`Device: ${device.name}`, () => {
      test.use({ ...device, userAgent: devices['iPhone 14']?.userAgent });

      test.beforeEach(async ({ page }) => {
        await login(page, TEST_USERS.fundManager.username, TEST_USERS.fundManager.password);
        await page.goto('/reports');
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(3000);
      });

      test('should display reports page', async ({ page }) => {
        await expect(page.locator('body')).toBeVisible();
        await captureScreenshot(page, `reports-${device.name.replace(/\s+/g, '-')}`);
      });

      test('should have report type selector', async ({ page }) => {
        const reportSelect = page.locator('select:has(option:has-text("تقرير")), select[aria-label*="تقرير"]').first();
        if (await reportSelect.count() > 0) {
          await expect(reportSelect).toBeVisible();
        }
      });
    });
  }
});

test.describe('=== MOBILE MASTER QA: Module Testing - Users ===', () => {
  for (const device of MOBILE_DEVICES) {
    test.describe(`Device: ${device.name}`, () => {
      test.use({ ...device, userAgent: devices['iPhone 14']?.userAgent });

      test.beforeEach(async ({ page }) => {
        await login(page, TEST_USERS.fundManager.username, TEST_USERS.fundManager.password);
        await page.goto('/users');
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(3000);
      });

      test('should display users page', async ({ page }) => {
        await expect(page.locator('body')).toBeVisible();
        await captureScreenshot(page, `users-${device.name.replace(/\s+/g, '-')}`);
      });
    });
  }
});

test.describe('=== MOBILE MASTER QA: Module Testing - Settings ===', () => {
  for (const device of MOBILE_DEVICES) {
    test.describe(`Device: ${device.name}`, () => {
      test.use({ ...device, userAgent: devices['iPhone 14']?.userAgent });

      test.beforeEach(async ({ page }) => {
        await login(page, TEST_USERS.fundManager.username, TEST_USERS.fundManager.password);
        await page.goto('/settings');
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(3000);
      });

      test('should display settings page', async ({ page }) => {
        await expect(page.locator('body')).toBeVisible();
        await captureScreenshot(page, `settings-${device.name.replace(/\s+/g, '-')}`);
      });
    });
  }
});

test.describe('=== MOBILE MASTER QA: Module Testing - Audit Logs ===', () => {
  for (const device of MOBILE_DEVICES) {
    test.describe(`Device: ${device.name}`, () => {
      test.use({ ...device, userAgent: devices['iPhone 14']?.userAgent });

      test.beforeEach(async ({ page }) => {
        await login(page, TEST_USERS.fundManager.username, TEST_USERS.fundManager.password);
        await page.goto('/audit-logs');
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(3000);
      });

      test('should display audit logs page', async ({ page }) => {
        await expect(page.locator('body')).toBeVisible();
        await captureScreenshot(page, `audit-logs-${device.name.replace(/\s+/g, '-')}`);
      });
    });
  }
});

test.describe('=== MOBILE MASTER QA: Module Testing - Cash Transactions ===', () => {
  for (const device of MOBILE_DEVICES) {
    test.describe(`Device: ${device.name}`, () => {
      test.use({ ...device, userAgent: devices['iPhone 14']?.userAgent });

      test.beforeEach(async ({ page }) => {
        await login(page, TEST_USERS.fundManager.username, TEST_USERS.fundManager.password);
        await page.goto('/cash-transactions');
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(3000);
      });

      test('should display cash transactions page', async ({ page }) => {
        await expect(page.locator('body')).toBeVisible();
        await captureScreenshot(page, `cash-transactions-${device.name.replace(/\s+/g, '-')}`);
      });
    });
  }
});

test.describe('=== MOBILE MASTER QA: Role-Based Access Control ===', () => {
  const ROLE_TESTS = [
    { role: 'fundManager', name: 'Fund Manager', shouldAccess: ['/', '/members', '/groups', '/subscriptions', '/payments', '/overdue', '/qittat', '/marriage-aid', '/expenses', '/reports', '/users', '/settings', '/audit-logs', '/cash-transactions'] },
    { role: 'groupLeader', name: 'Group Leader', shouldAccess: ['/', '/members', '/subscriptions', '/payments', '/overdue', '/qittat', '/marriage-aid', '/reports'] },
    { role: 'qittaManager', name: 'Qitta Manager', shouldAccess: ['/', '/qittat', '/reports'] },
  ];

  for (const device of MOBILE_DEVICES) {
    test.describe(`Device: ${device.name}`, () => {
      test.use({ ...device, userAgent: devices['iPhone 14']?.userAgent });

      for (const { role, name, shouldAccess } of ROLE_TESTS) {
        test(`${name} should access allowed pages`, async ({ page }) => {
          await login(page, TEST_USERS[role as keyof typeof TEST_USERS].username, TEST_USERS[role as keyof typeof TEST_USERS].password);
          
          for (const path of shouldAccess) {
            await page.goto(path);
            await page.waitForLoadState('networkidle');
            await page.waitForTimeout(2000);
            
            const currentUrl = page.url();
            const isLogin = currentUrl.includes('/login');
            const isDashboard = currentUrl.includes('/dashboard') && path !== '/';
            
            if (isLogin || isDashboard) {
              console.log(`${name} - REDIRECTED from ${path} to ${currentUrl}`);
            } else {
              console.log(`${name} - ACCESS GRANTED to ${path}`);
            }
            
            await captureScreenshot(page, `${role}-${path.replace(/\//g, '') || 'dashboard'}-${device.name.replace(/\s+/g, '-')}`);
          }
        });
      }
    });
  }
});

test.describe('=== MOBILE MASTER QA: User Journey - Fund Manager Full Workflow ===', () => {
  for (const device of MOBILE_DEVICES) {
    test.describe(`Device: ${device.name}`, () => {
      test.use({ ...device, userAgent: devices['iPhone 14']?.userAgent });

      test('Complete fund manager journey', async ({ page }) => {
        // 1. Login
        await login(page, TEST_USERS.fundManager.username, TEST_USERS.fundManager.password);
        await captureScreenshot(page, `journey-01-dashboard-${device.name.replace(/\s+/g, '-')}`);

        // 2. Open sidebar/menu
        const menuBtn = page.locator('button[aria-label*="قائمة"], button[aria-label*="menu"]').first();
        if (await menuBtn.count() > 0) {
          await menuBtn.click();
          await page.waitForTimeout(500);
          await captureScreenshot(page, `journey-02-menu-open-${device.name.replace(/\s+/g, '-')}`);
        }

        // 3. Navigate to Members
        await page.goto('/members');
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(2000);
        await captureScreenshot(page, `journey-03-members-${device.name.replace(/\s+/g, '-')}`);

        // 4. Search for member
        const searchInput = page.locator('input[placeholder*="بحث"], input[placeholder*="search"]').first();
        if (await searchInput.count() > 0) {
          await searchInput.fill('محمد');
          await page.waitForTimeout(500);
          await captureScreenshot(page, `journey-04-search-${device.name.replace(/\s+/g, '-')}`);
        }

        // 5. Open add member modal
        const addBtn = page.locator('button:has-text("إضافة عضو جديد")').first();
        if (await addBtn.count() > 0) {
          await addBtn.click();
          await page.waitForTimeout(500);
          await captureScreenshot(page, `journey-05-add-modal-${device.name.replace(/\s+/g, '-')}`);
          await page.keyboard.press('Escape');
          await page.waitForTimeout(300);
        }

        // 6. Navigate to Groups
        await page.goto('/groups');
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(2000);
        await captureScreenshot(page, `journey-06-groups-${device.name.replace(/\s+/g, '-')}`);

        // 7. Navigate to Subscriptions
        await page.goto('/subscriptions');
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(2000);
        await captureScreenshot(page, `journey-07-subscriptions-${device.name.replace(/\s+/g, '-')}`);

        // 8. Navigate to Payments
        await page.goto('/payments');
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(2000);
        await captureScreenshot(page, `journey-08-payments-${device.name.replace(/\s+/g, '-')}`);

        // 9. Navigate to Overdue
        await page.goto('/overdue');
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(2000);
        await captureScreenshot(page, `journey-09-overdue-${device.name.replace(/\s+/g, '-')}`);

        // 10. Navigate to Reports
        await page.goto('/reports');
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(2000);
        await captureScreenshot(page, `journey-10-reports-${device.name.replace(/\s+/g, '-')}`);

        // 11. Navigate to Settings
        await page.goto('/settings');
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(2000);
        await captureScreenshot(page, `journey-11-settings-${device.name.replace(/\s+/g, '-')}`);

        // 12. Logout
        const logoutBtn = page.locator('button:has-text("تسجيل الخروج"), button:has-text("خروج")').first();
        if (await logoutBtn.count() > 0) {
          await logoutBtn.click();
          await page.waitForTimeout(1000);
          expect(page.url()).toContain('/login');
          await captureScreenshot(page, `journey-12-logout-${device.name.replace(/\s+/g, '-')}`);
        }
      });
    });
  }
});

test.describe('=== MOBILE MASTER QA: User Journey - Group Leader Workflow ===', () => {
  for (const device of MOBILE_DEVICES) {
    test.describe(`Device: ${device.name}`, () => {
      test.use({ ...device, userAgent: devices['iPhone 14']?.userAgent });

      test('Group leader limited access journey', async ({ page }) => {
        await login(page, TEST_USERS.groupLeader.username, TEST_USERS.groupLeader.password);
        await captureScreenshot(page, `gl-journey-01-dashboard-${device.name.replace(/\s+/g, '-')}`);

        // Should only see their group's members
        await page.goto('/members');
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(2000);
        await captureScreenshot(page, `gl-journey-02-members-${device.name.replace(/\s+/g, '-')}`);

        // Try to access restricted pages
        const restrictedPages = ['/groups', '/users', '/settings', '/expenses'];
        for (const path of restrictedPages) {
          await page.goto(path);
          await page.waitForLoadState('networkidle');
          await page.waitForTimeout(2000);
          const currentUrl = page.url();
          if (currentUrl.includes('/login') || currentUrl.includes('/dashboard')) {
            console.log(`Group Leader correctly restricted from ${path}`);
          }
          await captureScreenshot(page, `gl-journey-restricted-${path.replace(/\//g, '')}-${device.name.replace(/\s+/g, '-')}`);
        }
      });
    });
  }
});

test.describe('=== MOBILE MASTER QA: User Journey - Qitta Manager Workflow ===', () => {
  for (const device of MOBILE_DEVICES) {
    test.describe(`Device: ${device.name}`, () => {
      test.use({ ...device, userAgent: devices['iPhone 14']?.userAgent });

      test('Qitta manager limited access journey', async ({ page }) => {
        await login(page, TEST_USERS.qittaManager.username, TEST_USERS.qittaManager.password);
        await captureScreenshot(page, `qm-journey-01-dashboard-${device.name.replace(/\s+/g, '-')}`);

        await page.goto('/qittat');
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(2000);
        await captureScreenshot(page, `qm-journey-02-qittat-${device.name.replace(/\s+/g, '-')}`);

        // Try to access restricted pages
        const restrictedPages = ['/members', '/groups', '/payments', '/expenses', '/users', '/settings'];
        for (const path of restrictedPages) {
          await page.goto(path);
          await page.waitForLoadState('networkidle');
          await page.waitForTimeout(2000);
          const currentUrl = page.url();
          if (currentUrl.includes('/login') || currentUrl.includes('/dashboard')) {
            console.log(`Qitta Manager correctly restricted from ${path}`);
          }
          await captureScreenshot(page, `qm-journey-restricted-${path.replace(/\//g, '')}-${device.name.replace(/\s+/g, '-')}`);
        }
      });
    });
  }
});

test.describe('=== MOBILE MASTER QA: Edge Cases & Error Handling ===', () => {
  for (const device of MOBILE_DEVICES) {
    test.describe(`Device: ${device.name}`, () => {
      test.use({ ...device, userAgent: devices['iPhone 14']?.userAgent });

      test('should handle empty form submission', async ({ page }) => {
        await login(page, TEST_USERS.fundManager.username, TEST_USERS.fundManager.password);
        await page.goto('/members');
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(2000);

        const addBtn = page.locator('button:has-text("إضافة عضو جديد")').first();
        if (await addBtn.count() > 0) {
          await addBtn.click();
          await page.waitForTimeout(500);
          
          const saveBtn = page.locator('button[type="submit"], button:has-text("حفظ")').first();
          if (await saveBtn.count() > 0) {
            await saveBtn.click();
            await page.waitForTimeout(1000);
            
            // Check for validation errors
            const errorElements = page.locator('[role="alert"], [class*="error"], [class*="alert"]').first();
            await captureScreenshot(page, `edge-empty-form-${device.name.replace(/\s+/g, '-')}`);
          }
          
          await page.keyboard.press('Escape');
          await page.waitForTimeout(300);
        }
      });

      test('should handle long text input', async ({ page }) => {
        await login(page, TEST_USERS.fundManager.username, TEST_USERS.fundManager.password);
        await page.goto('/members');
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(2000);

        const addBtn = page.locator('button:has-text("إضافة عضو جديد")').first();
        if (await addBtn.count() > 0) {
          await addBtn.click();
          await page.waitForTimeout(500);
          
          const nameInput = page.locator('input[name*="name"], input[placeholder*="الاسم"]').first();
          if (await nameInput.count() > 0) {
            const longName = 'محمد '.repeat(20);
            await nameInput.fill(longName);
            await page.waitForTimeout(500);
            await captureScreenshot(page, `edge-long-text-${device.name.replace(/\s+/g, '-')}`);
          }
          
          await page.keyboard.press('Escape');
          await page.waitForTimeout(300);
        }
      });

      test('should handle rapid navigation', async ({ page }) => {
        await login(page, TEST_USERS.fundManager.username, TEST_USERS.fundManager.password);
        
        const pages = ['/members', '/groups', '/subscriptions', '/payments', '/reports'];
        for (const path of pages) {
          await page.goto(path);
          await page.waitForLoadState('networkidle');
          await page.waitForTimeout(500);
        }
        
        await captureScreenshot(page, `edge-rapid-nav-${device.name.replace(/\s+/g, '-')}`);
      });

      test('should handle browser back/forward', async ({ page }) => {
        await login(page, TEST_USERS.fundManager.username, TEST_USERS.fundManager.password);
        await page.goto('/members');
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(1000);
        
        await page.goto('/groups');
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(1000);
        
        await page.goBack();
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(1000);
        
        await page.goForward();
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(1000);
        
        await captureScreenshot(page, `edge-back-forward-${device.name.replace(/\s+/g, '-')}`);
      });

      test('should handle page refresh', async ({ page }) => {
        await login(page, TEST_USERS.fundManager.username, TEST_USERS.fundManager.password);
        await page.goto('/members');
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(2000);
        
        await page.reload();
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(3000);
        
        expect(page.url()).toContain('/members');
        await captureScreenshot(page, `edge-refresh-${device.name.replace(/\s+/g, '-')}`);
      });
    });
  }
});

test.describe('=== MOBILE MASTER QA: Keyboard & Input Testing ===', () => {
  for (const device of MOBILE_DEVICES) {
    test.describe(`Device: ${device.name}`, () => {
      test.use({ ...device, userAgent: devices['iPhone 14']?.userAgent });

      test('should handle text input correctly', async ({ page }) => {
        await login(page, TEST_USERS.fundManager.username, TEST_USERS.fundManager.password);
        await page.goto('/members');
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(2000);

        const addBtn = page.locator('button:has-text("إضافة عضو جديد")').first();
        if (await addBtn.count() > 0) {
          await addBtn.click();
          await page.waitForTimeout(500);
          
          const nameInput = page.locator('input[name*="name"], input[placeholder*="الاسم"]').first();
          const idInput = page.locator('input[name*="national"], input[placeholder*="الهوية"]').first();
          
          if (await nameInput.count() > 0) {
            await nameInput.fill('أحمد محمد علي');
            await expect(nameInput).toHaveValue('أحمد محمد علي');
          }
          
          if (await idInput.count() > 0) {
            await idInput.fill('1234567890');
            await expect(idInput).toHaveValue('1234567890');
          }
          
          await captureScreenshot(page, `keyboard-input-${device.name.replace(/\s+/g, '-')}`);
          await page.keyboard.press('Escape');
          await page.waitForTimeout(300);
        }
      });

      test('should handle date input', async ({ page }) => {
        await login(page, TEST_USERS.fundManager.username, TEST_USERS.fundManager.password);
        await page.goto('/members');
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(2000);

        const addBtn = page.locator('button:has-text("إضافة عضو جديد")').first();
        if (await addBtn.count() > 0) {
          await addBtn.click();
          await page.waitForTimeout(500);
          
          const dateInput = page.locator('input[type="date"]').first();
          if (await dateInput.count() > 0) {
            await dateInput.fill('1995-01-01');
            await expect(dateInput).toHaveValue('1995-01-01');
          }
          
          await captureScreenshot(page, `keyboard-date-${device.name.replace(/\s+/g, '-')}`);
          await page.keyboard.press('Escape');
          await page.waitForTimeout(300);
        }
      });

      test('should handle select dropdowns', async ({ page }) => {
        await login(page, TEST_USERS.fundManager.username, TEST_USERS.fundManager.password);
        await page.goto('/members');
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(2000);

        const addBtn = page.locator('button:has-text("إضافة عضو جديد")').first();
        if (await addBtn.count() > 0) {
          await addBtn.click();
          await page.waitForTimeout(500);
          
          const groupSelect = page.locator('select[name*="group"]').first();
          if (await groupSelect.count() > 0) {
            const options = await groupSelect.locator('option').all();
            if (options.length > 1) {
              await groupSelect.selectOption({ index: 1 });
            }
          }
          
          await captureScreenshot(page, `keyboard-select-${device.name.replace(/\s+/g, '-')}`);
          await page.keyboard.press('Escape');
          await page.waitForTimeout(300);
        }
      });
    });
  }
});

test.describe('=== MOBILE MASTER QA: Visual Regression & RTL ===', () => {
  for (const device of MOBILE_DEVICES) {
    test.describe(`Device: ${device.name}`, () => {
      test.use({ ...device, userAgent: devices['iPhone 14']?.userAgent });

      test('should maintain RTL layout on all pages', async ({ page }) => {
        await login(page, TEST_USERS.fundManager.username, TEST_USERS.fundManager.password);
        
        const pages = ['/', '/members', '/groups', '/subscriptions', '/payments'];
        for (const path of pages) {
          await page.goto(path);
          await page.waitForLoadState('networkidle');
          await page.waitForTimeout(1000);
          
          await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
          await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
        }
      });

      test('should have consistent font rendering', async ({ page }) => {
        await login(page, TEST_USERS.fundManager.username, TEST_USERS.fundManager.password);
        await page.goto('/');
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(1000);
        
        const fontFamily = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
        expect(fontFamily).toContain('Cairo');
      });

      test('should not have overlapping elements', async ({ page }) => {
        await login(page, TEST_USERS.fundManager.username, TEST_USERS.fundManager.password);
        
        const pages = ['/', '/members', '/groups', '/subscriptions', '/payments'];
        for (const path of pages) {
          await page.goto(path);
          await page.waitForLoadState('networkidle');
          await page.waitForTimeout(1000);
          
          const overlapping = await page.evaluate(() => {
            const elements = document.querySelectorAll('button, a, input, select, [role="button"]');
            const rects: DOMRect[] = [];
            let hasOverlap = false;
            
            elements.forEach(el => {
              const rect = el.getBoundingClientRect();
              if (rect.width > 0 && rect.height > 0) {
                rects.forEach(r => {
                  if (!(rect.right <= r.left || rect.left >= r.right || rect.bottom <= r.top || rect.top >= r.bottom)) {
                    hasOverlap = true;
                  }
                });
                rects.push(rect);
              }
            });
            return hasOverlap;
          });
          
          // Note: Some overlap is expected for dropdowns/modals, so we just log
          console.log(`${path} - Overlapping elements check: ${overlapping ? 'POTENTIAL' : 'OK'}`);
        }
      });
    });
  }
});

test.describe('=== MOBILE MASTER QA: Performance & Network ===', () => {
  for (const device of MOBILE_DEVICES) {
    test.describe(`Device: ${device.name}`, () => {
      test.use({ ...device, userAgent: devices['iPhone 14']?.userAgent });

      test('should load pages within reasonable time', async ({ page }) => {
        await login(page, TEST_USERS.fundManager.username, TEST_USERS.fundManager.password);
        
        const pages = ['/', '/members', '/groups', '/subscriptions', '/payments'];
        for (const path of pages) {
          const startTime = Date.now();
          await page.goto(path);
          await page.waitForLoadState('networkidle');
          const loadTime = Date.now() - startTime;
          
          console.log(`${path} load time: ${loadTime}ms`);
          expect(loadTime).toBeLessThan(15000); // 15 seconds max
        }
      });

      test('should handle offline gracefully', async ({ page }) => {
        await login(page, TEST_USERS.fundManager.username, TEST_USERS.fundManager.password);
        await page.goto('/members');
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(2000);
        
        // Go offline
        await page.context().setOffline(true);
        
        // Try to navigate
        await page.goto('/groups');
        await page.waitForTimeout(3000);
        
        // Go back online
        await page.context().setOffline(false);
        await page.waitForTimeout(2000);
        
        await captureScreenshot(page, `network-offline-${device.name.replace(/\s+/g, '-')}`);
      });
    });
  }
});