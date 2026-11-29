import { test, expect } from '@playwright/test';

test('should check network for Firestore requests', async ({ page }) => {
  const firestoreRequests: any[] = [];
  
  page.on('request', request => {
    const url = request.url();
    if (url.includes('firestore') || url.includes('firestore.googleapis.com') || url.includes('datastore')) {
      firestoreRequests.push({
        url: url,
        method: request.method(),
        headers: request.headers(),
        postData: request.postData()
      });
    }
  });
  
  page.on('response', response => {
    const url = response.url();
    if (url.includes('firestore') || url.includes('firestore.googleapis.com') || url.includes('datastore')) {
      console.log('=== FIRESTORE RESPONSE ===', url, response.status());
    }
  });

  await page.goto('/login');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1000);
  
  console.log('=== Before login ===');
  console.log('Firestore requests:', firestoreRequests.length);
  
  await page.locator('#login-username').fill('m.mohsen');
  await page.locator('#login-password').fill('password123');
  await page.locator('button[type="submit"]').click();
  
  await page.waitForTimeout(15000);
  
  console.log('=== After login ===');
  console.log('Total Firestore requests:', firestoreRequests.length);
  firestoreRequests.forEach((req, i) => {
    console.log(`${i+1}. ${req.method} ${req.url}`);
  });
  
  const finalUrl = page.url();
  console.log('Final URL:', finalUrl);
});