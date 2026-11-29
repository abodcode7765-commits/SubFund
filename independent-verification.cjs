const { initializeApp: initializeAdminApp } = require('firebase-admin/app');
const { getFirestore: getAdminFirestore } = require('firebase-admin/firestore');
const { getAuth: getAdminAuth } = require('firebase-admin/auth');
const { initializeApp: initializeClientApp } = require('firebase/app');
const { getAuth, signInWithCustomToken, signOut, onAuthStateChanged, connectAuthEmulator } = require('firebase/auth');
const { getFirestore, doc, getDoc, connectFirestoreEmulator } = require('firebase/firestore');
const { getFunctions, httpsCallable, connectFunctionsEmulator } = require('firebase/functions');
const crypto = require('crypto');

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

async function testSignIn(username, password, expectedRole) {
  try {
    const result = await signInWithCustomAuthFn({ username, password });
    if (!result.data.customToken) {
      return { success: false, error: 'No custom token' };
    }
    await signInWithCustomToken(auth, result.data.customToken);
    
    await new Promise(resolve => {
      const unsubscribe = onAuthStateChanged(auth, (user) => {
        if (user) {
          unsubscribe();
          resolve(user);
        }
      });
    });
    
    const userDoc = await getDoc(doc(db, 'system_users', auth.currentUser.uid));
    if (!userDoc.exists()) {
      return { success: false, error: 'User document not found' };
    }
    
    const userData = userDoc.data();
    if (userData.role !== expectedRole) {
      return { success: false, error: `Role mismatch: expected ${expectedRole}, got ${userData.role}` };
    }
    
    return { success: true, userData, uid: auth.currentUser.uid, idToken: await auth.currentUser.getIdToken() };
  } catch (error) {
    return { success: false, error: error.message, details: error.details };
  }
}

async function runTests() {
  console.log('=== INDEPENDENT SECURITY VERIFICATION TESTS ===\n');
  
  // Setup test data
  console.log('Setting up test users...');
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
  ];
  
  for (const user of testUsers) {
    const salt = generateSalt();
    user.password_salt = salt;
    user.password_hash = hashPassword(TEST_PASSWORD, salt);
    await adminDb.collection('system_users').doc(user.id).set(user);
    // Set custom claims for trigger
    await adminAuth.setCustomUserClaims(user.id, {
      role: user.role,
      group_id: user.group_id || null,
      permissions: user.permissions || [],
      status: user.status,
    });
  }
  
  // Create test group
  await adminDb.collection('groups').doc('group-1').set({
    name: 'مجموعة الاختبار',
    leader_id: 'group-leader-uid',
    leader_name: 'رئيس المجموعة',
    description: 'مجموعة للاختبار',
    created_at: admin.firestore.FieldValue.serverTimestamp(),
  });
  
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
    created_at: admin.firestore.FieldValue.serverTimestamp(),
  });
  
  // Create test subscription
  await adminDb.collection('subscriptions').doc('sub-1').set({
    member_id: 'member-1',
    year: 2024,
    status: 'نشط',
    created_at: admin.firestore.FieldValue.serverTimestamp(),
  });
  
  console.log('Test data created.\n');
  
  // Wait for triggers
  await new Promise(resolve => setTimeout(resolve, 1000));
  
  // ============================================================
  // TEST 1: CRITICAL-01 - Disabled User Session Persistence
  // ============================================================
  console.log('=== TEST 1: CRITICAL-01 - Disabled User Session Persistence ===');
  
  // Sign in as group leader
  const signInResult = await testSignIn('group.leader', 'password123', 'رئيس المجموعة');
  if (!signInResult.success) {
    console.log('❌ FAIL: Initial sign in failed:', signInResult.error);
  } else {
    console.log('✅ Initial sign in successful');
    console.log('   UID:', signInResult.uid);
    console.log('   ID Token obtained (length):', signInResult.idToken.length);
    
    // Now disable the user via Cloud Function (as fund manager)
    await signOut(auth);
    
    // Sign in as fund manager
    const fmResult = await testSignIn('fund.manager', 'password123', 'مدير الصندوق');
    if (!fmResult.success) {
      console.log('❌ FAIL: Fund manager sign in failed');
    } else {
      console.log('✅ Fund manager signed in');
      
      // Disable the group leader
      const disableResult = await disableSystemUserFn({ userId: 'group-leader-uid' });
      console.log('Disable result:', disableResult.data);
      
      await signOut(auth);
      
      // Now try to sign in as the disabled user (should fail at Cloud Function level)
      const disabledSignIn = await testSignIn('group.leader', 'password123', 'رئيس المجموعة');
      if (!disabledSignIn.success) {
        console.log('✅ PASS: Disabled user rejected at Cloud Function level');
        console.log('   Error:', disabledSignIn.error);
      } else {
        console.log('❌ FAIL: Disabled user was allowed to sign in!');
      }
      
      console.log('\n   NOTE: Security Rules check request.auth.token.status (from Custom Claims in ID token)');
      console.log('   ID tokens are valid for up to 1 hour after disable.');
      console.log('   Custom Claims are updated by syncCustomClaims trigger when status changes in Firestore.');
      console.log('   CRITICAL-01 REMAINS: ID token window of up to 1 hour where stale claims allow access.');
    }
  }
  
  // ============================================================
  // TEST 2: HIGH-02 - Orphaned Firebase Auth Users on Create Failure
  // ============================================================
  console.log('\n=== TEST 2: HIGH-02 - Orphaned Auth User Cleanup ===');
  
  // Sign in as fund manager
  await testSignIn('fund.manager', 'password123', 'مدير الصندوق');
  
  // Try to create a user with invalid groupId (should fail validation and cleanup)
  try {
    const result = await createSystemUserFn({
      name: 'Test User',
      username: 'test.user.orphan',
      password: 'password123',
      role: 'رئيس المجموعة',
      groupId: 'non-existent-group',  // This should fail validation
      groupName: 'Non-existent',
      permissions: ['dashboard', 'members'],
      status: 'نشط',
    });
    console.log('❌ FAIL: Create should have failed with invalid groupId');
    console.log('   Result:', result.data);
  } catch (error) {
    console.log('✅ PASS: Create correctly rejected invalid groupId');
    console.log('   Error:', error.message);
  }
  
  // Verify no orphaned Auth user was left
  try {
    await adminAuth.getUserByEmail('test.user.orphan@supervision-fund.local');
    console.log('❌ FAIL: Orphaned Auth user exists!');
  } catch (e) {
    if (e.code === 'auth/user-not-found') {
      console.log('✅ PASS: No orphaned Auth user (correctly cleaned up or never created)');
    } else {
      console.log('   Unexpected error:', e.message);
    }
  }
  
  await signOut(auth);
  
  // ============================================================
  // TEST 3: HIGH-03 - Auth/Firestore Sync Inconsistency on Update
  // ============================================================
  console.log('\n=== TEST 3: HIGH-03 - Update Consistency ===');
  
  // Sign in as fund manager
  await testSignIn('fund.manager', 'password123', 'مدير الصندوق');
  
  // Try to update user with invalid role (should fail validation)
  try {
    const result = await updateSystemUserFn({
      userId: 'group-leader-uid',
      role: 'invalid-role',
    });
    console.log('❌ FAIL: Update should have failed with invalid role');
  } catch (error) {
    console.log('✅ PASS: Update correctly rejected invalid role');
    console.log('   Error:', error.message);
  }
  
  // Test valid update with role change
  const updateResult = await updateSystemUserFn({
    userId: 'qitta-manager-uid',
    role: 'رئيس المجموعة',
    groupId: 'group-1',
    groupName: 'مجموعة الاختبار',
    permissions: ['dashboard', 'members', 'groups', 'subscriptions', 'overdue', 'reports'],
  });
  console.log('Role change result:', updateResult.data);
  
  if (updateResult.data?.success) {
    console.log('✅ Role change succeeded');
    
    // Verify Firestore was updated
    const userDoc = await adminDb.collection('system_users').doc('qitta-manager-uid').get();
    if (userDoc.exists) {
      const data = userDoc.data();
      if (data.role === 'رئيس المجموعة') {
        console.log('✅ Firestore role updated correctly');
      } else {
        console.log('❌ Firestore role NOT updated:', data.role);
      }
    }
    
    // Verify Custom Claims were updated
    await new Promise(resolve => setTimeout(resolve, 500));
    const authUser = await adminAuth.getUser('qitta-manager-uid');
    const claims = authUser.customClaims || {};
    if (claims.role === 'رئيس المجموعة') {
      console.log('✅ Custom Claims updated correctly');
    } else {
      console.log('❌ Custom Claims NOT updated:', claims);
    }
  }
  
  await signOut(auth);
  
  // ============================================================
  // TEST 4: HIGH-07 - Subscriptions Collection Rules
  // ============================================================
  console.log('\n=== TEST 4: HIGH-07 - Subscriptions Collection Rules ===');
  
  // Test as Fund Manager (should succeed)
  await testSignIn('fund.manager', 'password123', 'مدير الصندوق');
  
  try {
    const subDoc = await getDoc(doc(db, 'subscriptions', 'sub-1'));
    if (subDoc.exists()) {
      console.log('✅ Fund Manager can read subscriptions');
    } else {
      console.log('❌ Fund Manager could not read subscription');
    }
  } catch (e) {
    console.log('❌ Fund Manager read failed:', e.message);
  }
  
  await signOut(auth);
  
  // Test as Group Leader (should succeed for own group)
  await testSignIn('group.leader', 'password123', 'رئيس المجموعة');
  
  try {
    const subDoc = await getDoc(doc(db, 'subscriptions', 'sub-1'));
    if (subDoc.exists()) {
      console.log('✅ Group Leader can read subscriptions for own group member');
    } else {
      console.log('❌ Group Leader could not read subscription');
    }
  } catch (e) {
    console.log('❌ Group Leader read failed:', e.message);
  }
  
  await signOut(auth);
  
  // Test as Qitta Manager (should fail)
  await testSignIn('qitta.manager', 'password123', 'مسؤول القطات');
  
  try {
    const subDoc = await getDoc(doc(db, 'subscriptions', 'sub-1'));
    if (subDoc.exists()) {
      console.log('❌ Qitta Manager should NOT read subscriptions but did!');
    } else {
      console.log('✅ Qitta Manager correctly denied access to subscriptions');
    }
  } catch (e) {
    console.log('✅ Qitta Manager correctly denied (error:', e.message, ')');
  }
  
  await signOut(auth);
  
  // ============================================================
  // TEST 5: Rate Limiting on signInWithCustomAuth
  // ============================================================
  console.log('\n=== TEST 5: Rate Limiting on signInWithCustomAuth ===');
  
  // Make 6 failed attempts (limit is 5 per 15 min)
  let rateLimited = false;
  for (let i = 1; i <= 6; i++) {
    try {
      await signInWithCustomAuthFn({ username: 'fund.manager', password: 'wrongpassword' });
    } catch (error) {
      if (error.message.includes('محاولات كثيرة') || error.code === 'resource-exhausted') {
        rateLimited = true;
        console.log(`✅ Rate limited on attempt ${i}`);
        break;
      }
    }
  }
  
  if (!rateLimited) {
    console.log('❌ Rate limiting NOT working - all 6 attempts allowed');
  }
  
  // ============================================================
  // TEST 6: Collections Coverage
  // ============================================================
  console.log('\n=== TEST 6: Collections Coverage Verification ===');
  
  // Sign in as Fund Manager
  await testSignIn('fund.manager', 'password123', 'مدير الصندوق');
  
  const collections = [
    'system_users', 'groups', 'members', 'member_directory',
    'year_configs', 'member_subscriptions', 'subscriptions', 'dues',
    'payments', 'cash_transactions', 'financial_transactions',
    'expenses', 'qittat', 'marriage_aids', 'fund_settings', 'audit_logs'
  ];
  
  for (const coll of collections) {
    try {
      const snap = await db.collection(coll).limit(1).get();
      console.log(`✅ ${coll}: accessible (${snap.size} docs)`);
    } catch (e) {
      console.log(`❌ ${coll}: ${e.message}`);
    }
  }
  
  // Test Qitta Manager access to groups and member_directory (MEDIUM-09)
  await signOut(auth);
  await testSignIn('qitta.manager', 'password123', 'مسؤول القطات');
  
  try {
    const snap = await db.collection('groups').limit(1).get();
    console.log(`⚠️ Qitta Manager CAN read groups (MEDIUM-09): ${snap.size} docs`);
  } catch (e) {
    console.log(`✅ Qitta Manager correctly denied groups: ${e.message}`);
  }
  
  try {
    const snap = await db.collection('member_directory').limit(1).get();
    console.log(`⚠️ Qitta Manager CAN read member_directory: ${snap.size} docs`);
  } catch (e) {
    console.log(`✅ Qitta Manager correctly denied member_directory: ${e.message}`);
  }
  
  await signOut(auth);
  
  // ============================================================
  // TEST 7: App Check Status
  // ============================================================
  console.log('\n=== TEST 7: App Check Configuration ===');
  console.log('ℹ️ App Check not configured in firebase.json or client code');
  console.log('   This is a RECOMMENDED hardening, not a blocking issue');
  
  console.log('\n=== ALL INDEPENDENT TESTS COMPLETED ===');
}

runTests().catch(console.error);