const { initializeApp, getApps, cert } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const crypto = require('crypto');
const fs = require('fs');

// Must set emulator host BEFORE initializing Firebase Admin
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8081';
// Use service account key for emulator
const serviceAccount = require('./serviceAccountKey.json');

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

async function seedEmulator() {
  console.log('🌱 Seeding Firestore Emulator...');
  
  // Initialize Firebase Admin for emulator with service account key
  if (getApps().length === 0) {
    initializeApp({
      projectId: 'supervision-fund',
      credential: cert(serviceAccount),
    });
  }
  
  const db = getFirestore();
  
  try {
    // Create test users
    const testUsers = [
      {
        id: 'test-fund-manager',
        username: 'm.mohsen',
        name: 'محمد محسن (مدير الصندوق)',
        role: 'مدير الصندوق',
        group_id: null,
        group_name: '',
        permissions: [
          'dashboard', 'members', 'groups', 'subscriptions', 'payments',
          'overdue', 'qittat', 'marriage-aid', 'expenses', 'reports',
          'users', 'settings', 'audit-logs', 'cash-transactions'
        ],
        status: 'نشط',
        password: 'password123',
      },
      {
        id: 'test-group-leader',
        username: 'group.leader',
        name: 'قائد المجموعة التجريبية',
        role: 'رئيس المجموعة',
        group_id: 'test-group-1',
        group_name: 'مجموعة الاختبار',
        permissions: ['dashboard', 'members', 'groups', 'subscriptions', 'overdue', 'reports'],
        status: 'نشط',
        password: 'password123',
      },
      {
        id: 'test-qitta-manager',
        username: 'qitta.manager',
        name: 'مسؤول القطات التجريبي',
        role: 'مسؤول القطات',
        group_id: 'test-group-1',
        group_name: 'مجموعة الاختبار',
        permissions: ['dashboard', 'qittat'],
        status: 'نشط',
        password: 'password123',
      },
    ];
    
    for (const user of testUsers) {
      const salt = generateSalt();
      const passwordHash = hashPassword(user.password, salt);
      
      // Create user in system_users
      await db.collection('system_users').doc(user.id).set({
        name: user.name,
        username: user.username,
        role: user.role,
        group_id: user.group_id,
        group_name: user.group_name,
        permissions: user.permissions,
        status: user.status,
        created_at: new Date(),
        updated_at: new Date(),
      });
      
      // Create credentials
      await db.collection('user_credentials').doc(user.id).set({
        password_salt: salt,
        password_hash: passwordHash,
        created_at: new Date(),
        updated_at: new Date(),
      });
      
      console.log(`✅ Created user: ${user.username} (${user.role})`);
    }
    
    // Create test group
    await db.collection('groups').doc('test-group-1').set({
      name: 'مجموعة الاختبار',
      leader_id: 'test-group-leader',
      leader_user_id: 'test-group-leader',
      description: 'مجموعة للاختبارات',
      created_at: new Date(),
      updated_at: new Date(),
    });
    console.log('✅ Created test group');
    
    // Create year config for 1447
    await db.collection('year_configs').doc('1447').set({
      year: 1447,
      foundingFee: 10000,
      monthlyFee: 2000,
      monthsCount: 12,
      isHijri: true,
      created_at: new Date(),
      updated_at: new Date(),
    });
    console.log('✅ Created year config 1447');
    
    // Create test members
    const testMembers = [
      {
        id: 'member-1',
        serial: 1,
        name: 'أحمد محمد',
        nationalId: '1010101010',
        birthDate: '2005-01-15',
        groupId: 'test-group-1',
        groupName: 'مجموعة الاختبار',
        memberStatus: 'نشط',
        phone: '0501234567',
        email: 'ahmed@example.com',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: 'member-2',
        serial: 2,
        name: 'فاطمة علي',
        nationalId: '2020202020',
        birthDate: '2006-03-20',
        groupId: 'test-group-1',
        groupName: 'مجموعة الاختبار',
        memberStatus: 'نشط',
        phone: '0507654321',
        email: 'fatima@example.com',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: 'member-3',
        serial: 3,
        name: 'محمد سعيد',
        nationalId: '3030303030',
        birthDate: '2007-07-10',
        groupId: 'test-group-2',
        groupName: 'مجموعة أخرى',
        memberStatus: 'نشط',
        phone: '0555555555',
        email: 'mohamed@example.com',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: 'member-4',
        serial: 4,
        name: 'عائشة عبدالله',
        nationalId: '4040404040',
        birthDate: '2004-11-25',
        groupId: 'test-group-1',
        groupName: 'مجموعة الاختبار',
        memberStatus: 'نشط',
        phone: '0566666666',
        email: 'aisha@example.com',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];
    
    for (const member of testMembers) {
      await db.collection('members').doc(member.id).set(member);
      console.log(`✅ Created member: ${member.name}`);
    }
    
    // Create test group 2
    await db.collection('groups').doc('test-group-2').set({
      name: 'مجموعة أخرى',
      leader_id: 'test-group-leader',
      leader_user_id: 'test-group-leader',
      description: 'مجموعة ثانية للاختبارات',
      created_at: new Date(),
      updated_at: new Date(),
    });
    console.log('✅ Created test group 2');
    
    console.log('🎉 Seeding completed successfully!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Seeding failed:', error);
    process.exit(1);
  }
}

function generateSalt() {
  return crypto.randomBytes(16).toString('hex');
}

function hashPassword(password, salt) {
  return crypto.pbkdf2Sync(password, salt, 200000, 32, 'sha256').toString('hex');
}

seedEmulator().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});