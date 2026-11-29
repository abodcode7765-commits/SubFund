const { initializeApp: initializeAdminApp, cert } = require('firebase-admin/app');
const { getFirestore: getAdminFirestore, FieldValue } = require('firebase-admin/firestore');
const { getAuth: getAdminAuth } = require('firebase-admin/auth');
const { initializeApp: initializeClientApp } = require('firebase/app');
const { getAuth, signInWithCustomToken, signOut, onAuthStateChanged, connectAuthEmulator } = require('firebase/auth');
const { getFirestore, doc, getDoc, connectFirestoreEmulator } = require('firebase/firestore');
const { getFunctions, httpsCallable, connectFunctionsEmulator } = require('firebase/functions');
const crypto = require('crypto');

// PBKDF2 config matching Cloud Function
const PBKDF2_ITERATIONS = 200000;
const KEY_LENGTH = 32;
const HASH_ALGORITHM = 'sha256';
const SALT_LENGTH = 16;

function generateSalt() {
  return crypto.randomBytes(SALT_LENGTH).toString('hex');
}

function hashPassword(password, salt) {
  return crypto.pbkdf2Sync(password, salt, PBKDF2_ITERATIONS, KEY_LENGTH, HASH_ALGORITHM).toString('hex');
}

// Set emulator env vars BEFORE initializing Admin SDK
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';

// Initialize Admin SDK for emulator
initializeAdminApp({
  projectId: 'supervision-fund-test',
});

const adminDb = getAdminFirestore();
const adminAuth = getAdminAuth();

// Firebase config for emulator (client SDK)
const firebaseConfig = {
  apiKey: "demo-api-key",
  projectId: "supervision-fund-test",
  authDomain: "supervision-fund-test.firebaseapp.com",
};

const clientApp = initializeClientApp(firebaseConfig);
const auth = getAuth(clientApp);
const db = getFirestore(clientApp);
const functions = getFunctions(clientApp);

connectAuthEmulator(auth, "http://127.0.0.1:9099");
connectFirestoreEmulator(db, '127.0.0.1', 8080);
connectFunctionsEmulator(functions, '127.0.0.1', 5001);

const signInWithCustomAuthFn = httpsCallable(functions, 'signInWithCustomAuth');
const createSystemUserFn = httpsCallable(functions, 'createSystemUser');
const updateSystemUserFn = httpsCallable(functions, 'updateSystemUser');
const disableSystemUserFn = httpsCallable(functions, 'disableSystemUser');

async function setupTestData() {
  console.log('Setting up test users via Admin SDK...');
  
  const TEST_PASSWORD = 'password123';
  
  const testUsers = [
    {
      id: 'fund-manager-uid',
      name: 'مدير الصندوق',
      username: 'fund.manager',
      role: 'مدير الصندوق',
      group_id: null,
      group_name: 'جميع المجموعات',
      permissions: ['dashboard', 'members', 'groups', 'subscriptions', 'payments', 'overdue', 'qittat', 'marriage-aid', 'expenses', 'reports', 'users', 'settings'],
      status: 'نشط',
      password_salt: '',
      password_hash: '',
      firebase_uid: 'fund-manager-uid',
    },
    {
      id: 'group-leader-uid',
      name: 'رئيس المجموعة',
      username: 'group.leader',
      role: 'رئيس المجموعة',
      group_id: 'group-1',
      group_name: 'مجموعة الاختبار',
      permissions: ['dashboard', 'members', 'groups', 'subscriptions', 'overdue', 'reports'],
      status: 'نشط',
      password_salt: '',
      password_hash: '',
      firebase_uid: 'group-leader-uid',
    },
    {
      id: 'qitta-manager-uid',
      name: 'مسؤول القطات',
      username: 'qitta.manager',
      role: 'مسؤول القطات',
      group_id: null,
      group_name: 'جميع المجموعات',
      permissions: ['qittat'],
      status: 'نشط',
      password_salt: '',
      password_hash: '',
      firebase_uid: 'qitta-manager-uid',
    },
    {
      id: 'disabled-user-uid',
      name: 'معطل',
      username: 'disabled.user',
      role: 'رئيس المجموعة',
      group_id: 'group-1',
      group_name: 'مجموعة الاختبار',
      permissions: ['dashboard', 'members'],
      status: 'معطل',
      password_salt: '',
      password_hash: '',
      firebase_uid: 'disabled-user-uid',
    },
  ];
  
  // Generate proper salt/hash for each user
  for (const user of testUsers) {
    const salt = generateSalt();
    user.password_salt = salt;
    user.password_hash = hashPassword(TEST_PASSWORD, salt);
  }
  
  for (const user of testUsers) {
    await adminDb.collection('system_users').doc(user.id).set(user);
    console.log(`Created user: ${user.username}`);
  }
  
  // Wait for syncCustomClaims trigger to fire
  console.log('Waiting for custom claims to sync...');
  await new Promise(resolve => setTimeout(resolve, 3000));
  
  // Create test group
  await adminDb.collection('groups').doc('group-1').set({
    name: 'مجموعة الاختبار',
    leader_id: 'group-leader-uid',
    leader_name: 'رئيس المجموعة',
    description: 'مجموعة للاختبار',
    created_at: FieldValue.serverTimestamp(),
  });
  console.log('Created group: group-1');
  
  // Create test member
  await adminDb.collection('members').doc('member-1').set({
    name: 'عضو اختبار',
    national_id: '1234567890',
    birth_date: '2000-01-01',
    group_id: 'group-1',
    group_name: 'مجموعة الاختبار',
    join_date: '2024-01-01',
    member_status: 'نشط',
    subscription_status: 'متأخر',
    serial: 1,
    created_at: FieldValue.serverTimestamp(),
  });
  console.log('Created member: member-1');
  await adminDb.collection('members').doc('member-1').set({
    name: 'عضو اختبار',
    national_id: '1234567890',
    birth_date: '2000-01-01',
    group_id: 'group-1',
    group_name: 'مجموعة الاختبار',
    join_date: '2024-01-01',
    member_status: 'نشط',
    subscription_status: 'متأخر',
    serial: 1,
    created_at: FieldValue.serverTimestamp(),
  });
  console.log('Created member: member-1');
}

async function testSignIn(username, password, expectedRole) {
  console.log(`\n=== Testing sign in for ${username} (expected: ${expectedRole}) ===`);
  try {
    const result = await signInWithCustomAuthFn({ username, password });
    console.log('Custom Token received:', result.data.customToken ? 'YES' : 'NO');
    
    if (result.data.customToken) {
      await signInWithCustomToken(auth, result.data.customToken);
      console.log('Signed in with custom token');
      
      // Wait for auth state
      await new Promise(resolve => {
        const unsubscribe = onAuthStateChanged(auth, (user) => {
          if (user) {
            console.log('Firebase Auth User:', user.uid);
            unsubscribe();
            resolve(user);
          }
        });
      });
      
      // Get user data from Firestore
      const userDoc = await getDoc(doc(db, 'system_users', auth.currentUser.uid));
      if (userDoc.exists()) {
        const userData = userDoc.data();
        console.log('User data from Firestore:', {
          name: userData.name,
          username: userData.username,
          role: userData.role,
          groupId: userData.group_id,
          status: userData.status,
        });
        
        if (userData.role === expectedRole) {
          console.log('✅ Role matches expected:', expectedRole);
          return { success: true, userData };
        } else {
          console.log('❌ Role mismatch. Expected:', expectedRole, 'Got:', userData.role);
          return { success: false, error: 'Role mismatch' };
        }
      } else {
        console.log('❌ User document not found in Firestore');
        return { success: false, error: 'User document not found' };
      }
    }
  } catch (error) {
    console.log('❌ Sign in failed:', error.message);
    if (error.details) console.log('  Details:', error.details);
    if (error.code) console.log('  Code:', error.code);
    return { success: false, error: error.message };
  }
}

async function runTests() {
  await setupTestData();
  
  console.log('\n\n=== SIGN IN TESTS ===');
  
  // Test 1: Fund Manager
  await testSignIn('fund.manager', 'password123', 'مدير الصندوق');
  await signOut(auth);
  
  // Test 2: Group Leader
  await testSignIn('group.leader', 'password123', 'رئيس المجموعة');
  await signOut(auth);
  
  // Test 3: Qitta Manager
  await testSignIn('qitta.manager', 'password123', 'مسؤول القطات');
  await signOut(auth);
  
  // Test 4: Disabled user (should fail)
  console.log('\n=== Testing disabled user (should fail) ===');
  try {
    const result = await signInWithCustomAuthFn({ username: 'disabled.user', password: 'password123' });
    console.log('❌ Disabled user should have been rejected but got:', result.data);
  } catch (error) {
    console.log('✅ Disabled user correctly rejected:', error.message);
    if (error.details) console.log('  Details:', error.details);
  }
  
  // Test 5: Wrong password (should fail)
  console.log('\n=== Testing wrong password (should fail) ===');
  try {
    const result = await signInWithCustomAuthFn({ username: 'fund.manager', password: 'wrongpassword' });
    console.log('❌ Wrong password should have been rejected but got:', result.data);
  } catch (error) {
    console.log('✅ Wrong password correctly rejected:', error.message);
    if (error.details) console.log('  Details:', error.details);
  }
  
  // Test 6: Non-existent user (should fail with generic error)
  console.log('\n=== Testing non-existent user (should fail) ===');
  try {
    const result = await signInWithCustomAuthFn({ username: 'nonexistent', password: 'password123' });
    console.log('❌ Non-existent user should have been rejected but got:', result.data);
  } catch (error) {
    console.log('✅ Non-existent user correctly rejected:', error.message);
    if (error.details) console.log('  Details:', error.details);
  }
  
  // Test 7: Disable user and verify they can't sign in
  console.log('\n=== Testing disable user via Cloud Function ===');
  try {
    // First sign in as fund manager to get permission
    await testSignIn('fund.manager', 'password123', 'مدير الصندوق');
    
    // Disable the group leader
    const disableResult = await disableSystemUserFn({ userId: 'group-leader-uid' });
    console.log('Disable result:', disableResult.data);
    
    await signOut(auth);
    
    // Try to sign in as disabled user (should fail)
    try {
      await testSignIn('group.leader', 'password123', 'رئيس المجموعة');
      console.log('❌ Disabled user should have been rejected');
    } catch (error) {
      console.log('✅ Disabled user correctly rejected after disable:', error.message);
    }
  } catch (error) {
    console.log('❌ Disable test failed:', error.message);
  }
  
  // Test 8: Change user role and verify new permissions
  console.log('\n=== Testing change user role via Cloud Function ===');
  try {
    // Sign in as fund manager
    await testSignIn('fund.manager', 'password123', 'مدير الصندوق');
    
    // Change qitta manager to group leader
    const updateResult = await updateSystemUserFn({ 
      userId: 'qitta-manager-uid', 
      role: 'رئيس المجموعة',
      groupId: 'group-1',
      groupName: 'مجموعة الاختبار',
      permissions: ['dashboard', 'members', 'groups', 'subscriptions', 'overdue', 'reports'],
    });
    console.log('Update result:', updateResult.data);
    
    await signOut(auth);
    
    // Try to sign in as qitta manager (now group leader)
    const signInResult = await testSignIn('qitta.manager', 'password123', 'رئيس المجموعة');
    if (signInResult.success && signInResult.userData.role === 'رئيس المجموعة') {
      console.log('✅ Role change reflected in sign in');
    } else {
      console.log('❌ Role change not reflected');
    }
    
    await signOut(auth);
  } catch (error) {
    console.log('❌ Role change test failed:', error.message);
  }
  
  // Test 9: Test revokeRefreshTokens - sign in, disable, verify forced re-auth
  console.log('\n=== Testing revokeRefreshTokens (disable forces re-auth) ===');
  try {
    // Sign in as group leader
    await testSignIn('group.leader', 'password123', 'رئيس المجموعة');
    const originalUid = auth.currentUser.uid;
    console.log('Original UID:', originalUid);
    
    // Sign in as fund manager to disable group leader
    await signOut(auth);
    await testSignIn('fund.manager', 'password123', 'مدير الصندوق');
    
    // Disable group leader (this calls revokeRefreshTokens)
    await disableSystemUserFn({ userId: 'group-leader-uid' });
    console.log('Disabled group leader');
    
    await signOut(auth);
    
    // Try to sign in as disabled user (should fail immediately)
    try {
      await testSignIn('group.leader', 'password123', 'رئيس المجموعة');
      console.log('❌ Disabled user should have been rejected');
    } catch (error) {
      console.log('✅ Disabled user correctly rejected after revokeRefreshTokens:', error.message);
    }
  } catch (error) {
    console.log('❌ Revoke test failed:', error.message);
  }
  
  console.log('\n\n=== ALL AUTH TESTS COMPLETED ===');
}

runTests().catch(console.error);