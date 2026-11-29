import { test, expect } from '@playwright/test';

test('should check Firestore directly', async ({ page }) => {
  await page.goto('/login');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1000);
  
  // Query Firestore directly via the app's firebase config
  const result = await page.evaluate(async () => {
    try {
      // Use the already initialized firebase app
      const { db } = await import('./src/config/firebase');
      const { collection, getDocs, query, where } = await import('firebase/firestore');
      
      const usersCol = collection(db, 'system_users');
      const q = query(usersCol, where('username', '==', 'm.mohsen'));
      const snapshot = await getDocs(q);
      
      if (snapshot.empty) {
        return { found: false, error: 'No user found with username m.mohsen' };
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
        saltLength: data.password_salt?.length,
        hashLength: data.password_hash?.length,
        permissions: data.permissions
      };
    } catch (e) {
      return { found: false, error: e.message, stack: e.stack };
    }
  });
  
  console.log('=== FIRESTORE DIRECT QUERY ===');
  console.log(JSON.stringify(result, null, 2));
});