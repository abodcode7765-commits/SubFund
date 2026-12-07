const { chromium } = require('playwright');
const { resolve } = require('path');

const AUTH_FILE = resolve(__dirname, 'tests', '.auth', 'fund-manager.json');

const TEST_ADMIN = { username: 'm.mohsen', password: 'password123' };

async function setupAuth() {
  console.log('🔐 Setting up auth state...');
  
  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext();
  const page = await context.newPage();
  
  try {
    await page.goto('http://localhost:5173/login');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForSelector('#login-username', { timeout: 15000 });
    await page.fill('#login-username', 'm.mohsen');
    await page.fill('#login-password', 'password123');
    await page.click('button[type="submit"]');
    await page.waitForURL('**/dashboard', { timeout: 30000 });
    await page.waitForLoadState('domcontentloaded');
    await page.waitForSelector('text=لوحة التحكم', { timeout: 15000 });
    
    // Save storage state
    await context.storageState({ path: 'tests/.auth/fund-manager.json' });
    console.log(`✅ Auth state saved to tests/.auth/fund-manager.json`);
  } catch (error) {
    console.error('❌ Auth setup failed:', error);
    throw error;
  } finally {
    await browser.close();
  }
}

setupAuth().catch(err => {
  console.error('❌ Setup failed:', err);
  process.exit(1);
});