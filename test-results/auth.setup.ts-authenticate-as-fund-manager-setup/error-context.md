# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: auth.setup.ts >> authenticate as fund manager
- Location: tests\auth.setup.ts:18:1

# Error details

```
Test timeout of 60000ms exceeded.
```

```
Error: page.waitForLoadState: Test timeout of 60000ms exceeded.
```

# Test source

```ts
  1  | import { test as setup, expect } from '@playwright/test';
  2  | 
  3  | const TEST_USERS = {
  4  |   fundManager: { username: 'm.mohsen', password: 'password123', role: 'مدير الصندوق' },
  5  | };
  6  | 
  7  | async function login(page: any, username: string, password: string) {
  8  |   await page.goto('/login');
  9  |   await page.waitForLoadState('networkidle');
  10 |   await page.waitForTimeout(1000);
  11 |   await page.locator('#login-username').fill(username);
  12 |   await page.locator('#login-password').fill(password);
  13 |   await page.locator('button[type="submit"]').click();
  14 |   await page.waitForURL('**/dashboard', { timeout: 30000, waitUntil: 'commit' });
  15 |   await page.waitForTimeout(5000);
  16 | }
  17 | 
  18 | setup('authenticate as fund manager', async ({ page }) => {
  19 |   await page.goto('/login');
> 20 |   await page.waitForLoadState('networkidle');
     |              ^ Error: page.waitForLoadState: Test timeout of 60000ms exceeded.
  21 |   await page.waitForTimeout(1000);
  22 |   await page.locator('#login-username').fill('m.mohsen');
  23 |   await page.locator('#login-password').fill('password123');
  24 |   await page.locator('button[type="submit"]').click();
  25 |   await page.waitForURL('**/dashboard', { timeout: 30000, waitUntil: 'commit' });
  26 |   await page.waitForTimeout(5000);
  27 |   
  28 |   // Save storage state including IndexedDB
  29 |   await page.context().storageState({ path: 'tests/.auth/fund-manager.json', indexedDB: true });
  30 | });
```