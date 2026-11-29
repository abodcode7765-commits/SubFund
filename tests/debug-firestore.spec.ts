import { test, expect } from '@playwright/test';

test('should check Firestore data and login', async ({ page }) => {
  await page.goto('/login');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1000);

  // Check if we can query Firestore directly
  const result = await page.evaluate(async () => {
    try {
      const { db } = await import('./src/config/firebase');
      const { collection, getDocs, query, where } = await import('firebase/firestore');
      
      const usersCol = collection(db, 'system_users');
      const q = query(usersCol, where('username', '==', 'm.mohsen'));
      const snapshot = await getDocs(q);
      
      if (snapshot.empty) {
        return { found: false, error: 'No user found' };
      }
      
      const doc = snapshot.docs[0];
      const data = doc.data();
      return { 
        found: true, 
        id: doc.id,
        username: data.username,
        name: data.name,
        role: data.role,
        status: data.status,
        hasSalt: !!data.password_salt,
        hasHash: !!data.password_hash,
        permissions: data.permissions
      };
    } catch (e) {
      return { found: false, error: e.message };
    }
  });
  
  console.log('=== FIRESTORE CHECK ===');
  console.log(JSON.stringify(result, null, 2));
  
  // Now try login
  await page.locator('#login-username').fill('m.mohsen');
  await page.locator('#login-password').fill('password123');
  await page.locator('button[type="submit"]').click();
  await page.waitForTimeout(10000);
  
  const finalUrl = page.url();
  console.log('Final URL:', finalUrl);
  
  await page.screenshot({ path: 'test-results/debug-login.png', fullPage: true });
});