import { test as setup, expect } from '@playwright/test';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const AUTH_FILE = resolve(__dirname, '..', 'tests', '.auth', 'fund-manager-emulator.json');

const TEST_ADMIN = { username: 'mohsen', password: '774067568' };

setup('authenticate as fund manager (emulator)', async ({ page }) => {
  page.on('console', msg => {
    if (msg.type() === 'error' || msg.type() === 'warning') {
      console.log(`[${msg.type().toUpperCase()}]:`, msg.text().substring(0, 200));
    }
  });
  
  await page.goto('http://localhost:5173/login');
  await page.waitForLoadState('domcontentloaded');
  
  // Wait for React to hydrate - check for a React-specific marker
  await page.waitForFunction(() => {
    const root = document.getElementById('root');
    return root && root.children.length > 0 && root.querySelector('form') !== null;
  }, { timeout: 30000 });
  
  await page.waitForTimeout(2000);

  // Check if already on dashboard
  if (page.url().includes('/dashboard') || await page.locator('text=لوحة التحكم').first().isVisible().catch(() => false)) {
    console.log('✅ Already on dashboard');
    await page.context().storageState({ path: AUTH_FILE });
    return;
  }

  // Fill login form
  await page.waitForSelector('#login-username', { timeout: 20000 });
  await page.fill('#login-username', TEST_ADMIN.username);
  await page.fill('#login-password', TEST_ADMIN.password);

  // Wait for OfflineBanner
  await page.waitForSelector('text=انقطع الاتصال', { state: 'hidden', timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(2000);

  // Wait for form to be fully interactive
  await page.waitForFunction(() => {
    const form = document.querySelector('form');
    const btn = form?.querySelector('button[type="submit"]');
    return form && btn && !btn.disabled;
  }, { timeout: 30000 });
  
  // Use page.evaluate to trigger React's onSubmit directly
  console.log('Triggering React onSubmit via evaluate...');
  await page.evaluate(() => {
    const form = document.querySelector('form');
    if (form) {
      // Create and dispatch a submit event that React will handle
      const event = new Event('submit', { bubbles: true, cancelable: true });
      form.dispatchEvent(event);
    }
  });
  
  // Wait for navigation
  await page.waitForURL('**/dashboard', { timeout: 60000 });
  console.log('Navigated to dashboard!');
  
  await page.waitForLoadState('domcontentloaded');
  await page.waitForSelector('text=لوحة التحكم', { timeout: 30000 });
  await page.waitForTimeout(3000);

  await page.context().storageState({ path: AUTH_FILE });
  console.log(`✅ Auth state saved`);
});

setup.setTimeout(180000);