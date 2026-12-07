# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: comprehensive.spec.ts >> Complete User Workflows - Fund Manager >> 1. Add New Member - Full Form Submit
- Location: tests\comprehensive.spec.ts:71:3

# Error details

```
TimeoutError: page.waitForURL: Timeout 60000ms exceeded.
=========================== logs ===========================
waiting for navigation to "**/dashboard" until "commit"
============================================================
```

# Page snapshot

```yaml
- generic [ref=f1e3]:
  - generic [ref=f1e5]:
    - generic [ref=f1e6]:
      - generic [ref=f1e7]:
        - heading "مرحباً بك في صندوق الإشراف" [level=1] [ref=f1e12]
        - paragraph [ref=f1e13]: نظام إدارة الصندوق العائلي – ذوي محسن
      - generic [ref=f1e14]:
        - alert [ref=f1e15]:
          - generic [ref=f1e18]: "Firebase: Error (auth/too-many-requests)."
        - generic [ref=f1e19]:
          - generic [ref=f1e20]: اسم المستخدم
          - textbox "اسم المستخدم" [disabled] [ref=f1e22]:
            - /placeholder: أدخل اسم المستخدم
            - text: mohsen
        - generic [ref=f1e23]:
          - generic [ref=f1e24]: كلمة المرور
          - generic [ref=f1e25]:
            - textbox "كلمة المرور" [disabled] [ref=f1e26]:
              - /placeholder: أدخل كلمة المرور
              - text: "774067568"
            - button "إظهار كلمة المرور" [disabled] [ref=f1e27]
        - button "جاري الدخول..." [disabled] [ref=f1e31]
    - generic [ref=f1e37]:
      - heading "إدارة مالية عائلية منظمة و شفافيه" [level=2] [ref=f1e38]
      - paragraph [ref=f1e39]: منصة إدارية متكاملة لمتابعة اشتراكات الأعضاء السنوية والشهرية، تنظيم المجموعات، إدارة القطات ومعونة الزواج، وإصدار التقارير المالية الدقيقة.
  - contentinfo [ref=f1e40]: جميع الحقوق محفوظة لصندوق الإشراف – ذوي محسن © 2026
```

# Test source

```ts
  1   | import { test, expect } from '@playwright/test';
  2   | 
  3   | const TEST_USER = { username: 'mohsen', password: '774067568' };
  4   | 
  5   | async function loginWithCustomToken(page) {
  6   |   // First do normal login to get Firebase Auth working
  7   |   await page.goto('/login');
  8   |   await page.waitForLoadState('domcontentloaded');
  9   |   await page.waitForTimeout(1000);
  10  |   
  11  |   await page.fill('#login-username', TEST_USER.username);
  12  |   await page.fill('#login-password', TEST_USER.password);
  13  |   
  14  |   await Promise.all([
> 15  |     page.waitForURL('**/dashboard', { timeout: 60000, waitUntil: 'commit' }),
      |          ^ TimeoutError: page.waitForURL: Timeout 60000ms exceeded.
  16  |     page.click('button[type="submit"]')
  17  |   ]);
  18  |   
  19  |   await page.waitForLoadState('domcontentloaded');
  20  |   await page.waitForSelector('text=لوحة التحكم', { timeout: 30000 });
  21  |   
  22  |   // Force Firebase Auth persistence by waiting for token
  23  |   await page.waitForTimeout(5000);
  24  |   
  25  |   // Verify we're logged in by checking localStorage for firebase auth
  26  |   const hasAuth = await page.evaluate(() => {
  27  |     const keys = Object.keys(localStorage);
  28  |     return keys.some(k => k.startsWith('firebase:authUser:'));
  29  |   });
  30  |   
  31  |   if (!hasAuth) {
  32  |     console.log('⚠️ Firebase auth not in localStorage, waiting more...');
  33  |     await page.waitForTimeout(5000);
  34  |   }
  35  | 
  36  |   // CRITICAL: Wait for AuthContext to load user role (canEdit = true)
  37  |   // Navigate to members page and wait for "Add" button to appear
  38  |   await page.goto('/members');
  39  |   await page.waitForLoadState('domcontentloaded');
  40  |   await page.waitForTimeout(3000);
  41  |   
  42  |   // Wait for the "Add" button to appear (proves canEdit=true and role loaded)
  43  |   await page.waitForSelector('button:has-text("إضافة عضو جديد")', { timeout: 30000 });
  44  |   console.log('✅ User role loaded - canEdit=true');
  45  | }
  46  | 
  47  | async function clickAddButton(page, buttonText) {
  48  |   const addBtn = page.locator(`button:has-text("${buttonText}")`).first();
  49  |   await expect(addBtn).toBeVisible({ timeout: 15000 });
  50  |   await addBtn.click();
  51  |   await page.waitForTimeout(500);
  52  | }
  53  | 
  54  | async function waitForModal(page) {
  55  |   const modal = page.locator('[role="dialog"], [class*="modal"], form').first();
  56  |   await expect(modal).toBeVisible({ timeout: 10000 });
  57  |   return modal;
  58  | }
  59  | 
  60  | async function clickSaveModal(page) {
  61  |   const saveBtn = page.locator('[role="dialog"] button:has-text("حفظ"), [role="dialog"] button:has-text("إضافة"), [role="dialog"] button:has-text("إنشاء"), [role="dialog"] button:has-text("تسجيل"), [role="dialog"] button[type="submit"]').first();
  62  |   await saveBtn.click();
  63  |   await page.waitForTimeout(3000);
  64  | }
  65  | 
  66  | test.describe('Complete User Workflows - Fund Manager', () => {
  67  |   test.beforeEach(async ({ page }) => {
  68  |     await loginWithCustomToken(page);
  69  |   });
  70  | 
  71  |   test('1. Add New Member - Full Form Submit', async ({ page }) => {
  72  |     console.log('📝 TEST 1: Add New Member');
  73  |     
  74  |     await page.goto('/members');
  75  |     await page.waitForLoadState('domcontentloaded');
  76  |     await page.waitForTimeout(2000);
  77  | 
  78  |     await clickAddButton(page, 'إضافة عضو جديد');
  79  |     await waitForModal(page);
  80  |     
  81  |     await page.waitForSelector('input[name*="name"], input[placeholder*="الاسم"]', { timeout: 10000 });
  82  |     
  83  |     const nameInput = page.locator('input[name*="name"], input[placeholder*="الاسم"]').first();
  84  |     const nationalIdInput = page.locator('input[name*="national"], input[placeholder*="الهوية"]').first();
  85  |     const birthDateInput = page.locator('input[name*="birth"], input[type="date"]').first();
  86  |     const groupSelect = page.locator('select[name*="group"], select[id*="group"]').first();
  87  |     
  88  |     await nameInput.fill('محمد أحمد اختبار');
  89  |     await nationalIdInput.fill('1000000004');
  90  |     await birthDateInput.fill('1995-03-15');
  91  |     
  92  |     if (await groupSelect.count() > 0) {
  93  |       await groupSelect.selectOption({ index: 1 });
  94  |     }
  95  |     
  96  |     await clickSaveModal(page);
  97  |     
  98  |     await page.waitForSelector('text=محمد أحمد اختبار', { timeout: 10000 });
  99  |     await page.screenshot({ path: 'test-results/comprehensive-01-add-member.png', fullPage: true });
  100 |     console.log('✅ Member added successfully');
  101 |   });
  102 | 
  103 |   test('2. Record Payment for Member', async ({ page }) => {
  104 |     console.log('💰 TEST 2: Record Payment');
  105 |     
  106 |     await page.goto('/payments');
  107 |     await page.waitForLoadState('domcontentloaded');
  108 |     await page.waitForTimeout(2000);
  109 | 
  110 |     await clickAddButton(page, 'تسجيل سداد جديد');
  111 |     await waitForModal(page);
  112 |     
  113 |     await page.waitForSelector('select[name*="member"], select[id*="member"]', { timeout: 10000 });
  114 |     
  115 |     const memberSelect = page.locator('select[name*="member"], select[id*="member"]').first();
```