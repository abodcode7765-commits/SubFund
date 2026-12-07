const { initializeApp } = require('firebase/app');
const { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword } = require('firebase/auth');
const { getFirestore, doc, setDoc, collection, writeBatch } = require('firebase/firestore');
const { connectAuthEmulator } = require('firebase/auth');
const { connectFirestoreEmulator } = require('firebase/firestore');

const firebaseConfig = {
  projectId: 'supervision-fund',
  apiKey: 'demo-api-key',
  authDomain: 'supervision-fund.firebaseapp.com',
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

connectAuthEmulator(auth, 'http://127.0.0.1:9199');
connectFirestoreEmulator(db, '127.0.0.1', 8081);

// Hash function (must match app's hashPassword)
const crypto = require('crypto');
async function hashPassword(password) {
  return crypto.createHash('sha256').update(password).digest('hex');
}

async function createTestUsers() {
  console.log('🔧 Creating test users in Firebase Emulator (correct email pattern)...\n');

  const users = [
    {
      username: 'mohsen',
      email: 'mohsen@supervision-fund.local',
      password: '774067568',
      role: 'fund_manager',
      name: 'محسن',
      groupId: null,
    },
    {
      username: 'abod',
      email: 'abod@supervision-fund.local',
      password: '774067568',
      role: 'group_leader',
      name: 'abod',
      groupId: 'group_1',
    },
  ];

  for (const user of users) {
    try {
      const cred = await createUserWithEmailAndPassword(auth, user.email, user.password);
      console.log(`✅ ${user.role} created:`, cred.user.uid);
      
      const passwordHash = await hashPassword(user.password);
      
      await setDoc(doc(db, 'system_users', cred.user.uid), {
        uid: cred.user.uid,
        username: user.username,
        email: user.email,
        name: user.name,
        role: user.role,
        status: 'active',
        group_id: user.groupId,
        group_name: user.groupId ? 'مجموعة الاختبار' : '',
        permissions: [],
        password_hash: passwordHash,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
      console.log(`✅ ${user.role} system_users document created with password hash`);
    } catch (e) {
      if (e.code === 'auth/email-already-in-use') {
        console.log(`ℹ️ ${user.role} already exists, signing in...`);
        await signInWithEmailAndPassword(auth, user.email, user.password);
      } else {
        console.error(`❌ ${user.role} error:`, e.message);
      }
    }
  }

  // Create a test group
  try {
    const batch = writeBatch(db);
    const groupRef = doc(db, 'groups', 'group_1');
    batch.set(groupRef, {
      name: 'مجموعة الاختبار',
      leaderId: 'abod', // will be replaced by actual UID
      leaderName: 'abod',
      memberIds: [],
      createdAt: new Date().toISOString(),
      isArchived: false,
    });
    await batch.commit();
    console.log('✅ Test group created');
  } catch (e) {
    console.log('ℹ️ Group may already exist');
  }

  // Create test year config
  try {
    const batch = writeBatch(db);
    const yearRef = doc(db, 'year_configs', '2026');
    batch.set(yearRef, {
      founding_fee: 20000,
      monthly_fee: 5000,
      months_count: 12,
      created_at: new Date().toISOString(),
    });
    await batch.commit();
    console.log('✅ Year config 2026 created');
  } catch (e) {
    console.log('ℹ️ Year config may already exist');
  }

  // Create test members
  try {
    const batch = writeBatch(db);
    const members = [
      { name: 'أحمد محمد', nationalId: '1234567890', birthDate: '2010-01-01', groupId: 'group_1', groupName: 'مجموعة الاختبار', joinDate: '2024-01-01', status: 'active' },
      { name: 'فاطمة علي', nationalId: '1234567891', birthDate: '2011-02-02', groupId: 'group_1', groupName: 'مجموعة الاختبار', joinDate: '2024-01-01', status: 'active' },
      { name: 'خالد عبدالله', nationalId: '1234567892', birthDate: '2009-03-03', groupId: 'group_1', groupName: 'مجموعة الاختبار', joinDate: '2024-01-01', status: 'active' },
    ];
    
    for (const member of members) {
      const memberRef = doc(collection(db, 'members'));
      batch.set(memberRef, {
        ...member,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    }
    await batch.commit();
    console.log('✅ Test members created');
  } catch (e) {
    console.log('ℹ️ Members may already exist');
  }

  console.log('\n✅ All test data created successfully!');
  console.log('📝 Login credentials (matching app expectations):');
  console.log('   Fund Manager: mohsen / 774067568 (email: mohsen@supervision-fund.local)');
  console.log('   Group Leader: abod / 774067568 (email: abod@supervision-fund.local)');
}

createTestUsers().catch(console.error);