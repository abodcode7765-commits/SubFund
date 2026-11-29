import { test, expect } from '@playwright/test';

test('debug MobileBottomNav DOM', async ({ page }) => {
  // Login first
  await page.goto('/login');
  await page.waitForLoadState('networkidle');
  await page.fill('#login-username', 'm.mohsen');
  await page.fill('#login-password', 'password123');
  await page.click('button[type="submit"]');
  await page.waitForURL('**/dashboard', { timeout: 30000 });
  await page.waitForTimeout(3000);

  // Check if MobileBottomNav exists in DOM
  const bottomNav = page.locator('[data-testid="mobile-bottom-nav"]');
  const count = await bottomNav.count();
  console.log(`MobileBottomNav count: ${count}`);

  if (count > 0) {
    const isVisible = await bottomNav.isVisible();
    console.log(`MobileBottomNav isVisible: ${isVisible}`);
    
    const boundingBox = await bottomNav.boundingBox();
    console.log(`MobileBottomNav boundingBox: ${JSON.stringify(boundingBox)}`);
    
    const display = await bottomNav.evaluate(el => getComputedStyle(el).display);
    console.log(`MobileBottomNav display: ${display}`);
    
    const visibility = await bottomNav.evaluate(el => getComputedStyle(el).visibility);
    console.log(`MobileBottomNav visibility: ${visibility}`);
    
    const opacity = await bottomNav.evaluate(el => getComputedStyle(el).opacity);
    console.log(`MobileBottomNav opacity: ${opacity}`);
    
    const zIndex = await bottomNav.evaluate(el => getComputedStyle(el).zIndex);
    console.log(`MobileBottomNav zIndex: ${zIndex}`);
  } else {
    console.log('MobileBottomNav NOT FOUND in DOM');
    
    // Check all nav elements
    const allNavs = await page.locator('nav').all();
    console.log(`Total nav elements: ${allNavs.length}`);
    for (let i = 0; i < allNavs.length; i++) {
      const nav = allNavs[i];
      const testId = await nav.getAttribute('data-testid');
      const className = await nav.getAttribute('class');
      const display = await nav.evaluate(el => getComputedStyle(el).display);
      console.log(`Nav ${i}: testId=${testId}, class=${className}, display=${display}`);
    }
    
    // Check body for any fixed bottom elements
    const fixedElements = await page.locator('[style*="fixed"][style*="bottom"]').all();
    console.log(`Fixed bottom elements: ${fixedElements.length}`);
  }
  
  // Check viewport
  const viewport = await page.evaluate(() => ({ width: window.innerWidth, height: window.innerHeight }));
  console.log(`Viewport: ${JSON.stringify(viewport)}`);
  
  // Check user permissions
  const userData = await page.evaluate(() => {
    // Try to get user from React context or localStorage
    return {
      localStorage: Object.keys(localStorage).reduce((acc, key) => {
        if (key.includes('user') || key.includes('auth') || key.includes('permission')) {
          acc[key] = localStorage.getItem(key);
        }
        return acc;
      }, {}),
      sessionStorage: Object.keys(sessionStorage).reduce((acc, key) => {
        if (key.includes('user') || key.includes('auth') || key.includes('permission')) {
          acc[key] = sessionStorage.getItem(key);
        }
        return acc;
      }, {})
    };
  });
  console.log('Storage data:', JSON.stringify(userData, null, 2));
});