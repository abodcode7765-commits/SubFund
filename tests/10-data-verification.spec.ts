import { test, expect } from '@playwright/test';

test.describe('Data Verification - Firebase/Firestore', () => {
  test('should verify Firestore has system_users collection', async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    
    // Inject a script to check Firestore directly
    const result = await page.evaluate(async () => {
      try {
        // Use the already loaded firebase modules
        const { db } = await import('./src/config/firebase');
        const { collection, getDocs, query, limit, where } = await import('firebase/firestore');
        
        // Check system_users
        const usersCol = collection(db, 'system_users');
        const usersSnapshot = await getDocs(query(usersCol, limit(10)));
        const users = usersSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        
        // Check members
        const membersCol = collection(db, 'members');
        const membersSnapshot = await getDocs(query(membersCol, limit(5)));
        const members = membersSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        
        // Check groups
        const groupsCol = collection(db, 'groups');
        const groupsSnapshot = await getDocs(query(groupsCol, limit(5)));
        const groups = groupsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        
        return { 
          success: true, 
          system_users: users, 
          members: members,
          groups: groups,
          counts: {
            system_users: users.length,
            members: members.length,
            groups: groups.length
          }
        };
      } catch (e) {
        return { success: false, error: e.message, stack: e.stack };
      }
    });
    
    console.log('=== FIRESTORE DATA CHECK ===');
    console.log(JSON.stringify(result, null, 2));
    
    await page.screenshot({ path: 'test-results/firestore-data-check.png', fullPage: true });
    
    expect(result.success).toBe(true);
    expect(result.counts.system_users).toBeGreaterThan(0);
  });

  test('should verify specific user exists for login', async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    const result = await page.evaluate(async () => {
      try {
        const { db } = await import('./src/config/firebase');
        const { collection, getDocs, query, where } = await import('firebase/firestore');
        
        // Check for m.mohsen user
        const usersCol = collection(db, 'system_users');
        const q = query(usersCol, where('username', '==', 'm.mohsen'));
        const snapshot = await getDocs(q);
        
        if (snapshot.empty) {
          return { found: false, error: 'User m.mohsen not found in system_users' };
        }
        
        const userDoc = snapshot.docs[0];
        const userData = userDoc.data();
        
        return { 
          found: true, 
          user: { id: userDoc.id, ...userData },
          expectedEmail: `${userData.username}@supervision-fund.local`
        };
      } catch (e) {
        return { found: false, error: e.message };
      }
    });
    
    console.log('=== USER m.mohsen CHECK ===');
    console.log(JSON.stringify(result, null, 2));
    
    expect(result.found).toBe(true);
    expect(result.user).toBeDefined();
    expect(result.user.username).toBe('m.mohsen');
    expect(result.user.status).toBe('نشط');
  });

  test('should test Firebase Auth signInWithEmailAndPassword', async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    const result = await page.evaluate(async () => {
      try {
        const { auth } = await import('./src/config/firebase');
        const { signInWithEmailAndPassword } = await import('firebase/auth');
        
        // Try to sign in
        const userCredential = await signInWithEmailAndPassword(
          auth, 
          'm.mohsen@supervision-fund.local', 
          'password123'
        );
        
        return { 
          success: true, 
          user: { 
            uid: userCredential.user.uid, 
            email: userCredential.user.email 
          }
        };
      } catch (e) {
        return { 
          success: false, 
          error: e.message,
          code: e.code
        };
      }
    });
    
    console.log('=== FIREBASE AUTH SIGN IN TEST ===');
    console.log(JSON.stringify(result, null, 2));
    
    await page.screenshot({ path: 'test-results/auth-signin-test.png', fullPage: true });
    
    // Don't fail the test - just report
    if (!result.success) {
      console.log('AUTH ERROR:', result.error, result.code);
    }
  });

  test('should verify all mockData collections exist', async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    
    const collections = [
      'system_users', 'members', 'groups', 'year_configs', 
      'subscriptions', 'payments', 'qittat', 'marriage_aids', 
      'expenses', 'fund_settings'
    ];
    
    const results = {};
    
    for (const colName of collections) {
      try {
        const result = await page.evaluate(async (name) => {
          const { db } = await import('./src/config/firebase');
          const { collection, getDocs, query, limit } = await import('firebase/firestore');
          
          const col = collection(db, name);
          const snapshot = await getDocs(query(col, limit(3)));
          
          return { 
            name, 
            count: snapshot.size, 
            sample: snapshot.docs.slice(0, 2).map(d => ({ id: d.id, ...d.data() }))
          };
        }, colName);
        
        results[colName] = result;
      } catch (e) {
        results[colName] = { error: e.message };
      }
    }
    
    console.log('=== ALL COLLECTIONS CHECK ===');
    console.log(JSON.stringify(results, null, 2));
    
    await page.screenshot({ path: 'test-results/all-collections-check.png', fullPage: true });
    
    // Check critical collections have data
    expect(results.system_users?.count).toBeGreaterThan(0);
    expect(results.members?.count).toBeGreaterThan(0);
    expect(results.groups?.count).toBeGreaterThan(0);
  });
});