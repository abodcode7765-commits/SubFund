import { test as setup, expect } from '@playwright/test';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const AUTH_FILE = resolve(__dirname, '..', 'tests', '.auth', 'fund-manager.json');

const TEST_ADMIN_UID = 'test-fund-manager-uid';

setup('authenticate as fund manager via custom token', async ({ page }) => {
  // Get custom token from Netlify function
  const response = await fetch('http://localhost:8888/.netlify/functions/get-custom-token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uid: TEST_ADMIN_UID, claims: { role: 'مدير الصندوق', admin: true } }),
  });
  
  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Failed to get custom token: ${response.status} - ${error}`);
  }
  
  const { token } = await response.json();
  console.log('✅ Custom token received');
  
  // Go to app and sign in with custom token
  await page.goto('http://localhost:5173/');
  await page.waitForLoadState('domcontentloaded');
  await page.waitForTimeout(1000);
  
  // Sign in with custom token via Firebase Auth
  await page.evaluate(async (customToken) => {
    const { getAuth, signInWithCustomToken } = await import('firebase/auth');
    const auth = getAuth();
    await signInWithCustomToken(auth, customToken);
  }, token);
  
  // Wait for auth state to settle
  await page.waitForTimeout(3000);
  
  // Navigate to dashboard
  await page.goto('http://localhost:5173/dashboard');
  await page.waitForLoadState('domcontentloaded');
  await page.waitForSelector('text=لوحة التحكم', { timeout: 30000 });
  await page.waitForTimeout(3000);
  
  // Save storage state
  await page.context().storageState({ path: AUTH_FILE });
  console.log(`✅ Auth state saved to ${AUTH_FILE}`);
});