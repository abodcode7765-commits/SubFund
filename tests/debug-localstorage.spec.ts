import { test } from '@playwright/test';

test('check localStorage', async ({ page }) => {
  await page.goto('http://localhost:5173/login');
  await page.waitForSelector('#login-username');
  await page.fill('#login-username', 'mohsen');
  await page.fill('#login-password', '774067568');
  await page.click('button[type="submit"]');
  await page.waitForURL('**/dashboard', { timeout: 90000 });
  await page.waitForLoadState('domcontentloaded');
  await page.waitForTimeout(5000);
  
  const localStorage = await page.evaluate(() => {
    const obj = {};
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      obj[key] = localStorage.getItem(key);
    }
    return obj;
  });
  
  console.log('localStorage keys:', Object.keys(localStorage));
  console.log('firebase keys:', Object.keys(localStorage).filter(k => k.includes('firebase')));
});