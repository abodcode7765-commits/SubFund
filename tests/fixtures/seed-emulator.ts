import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import * as crypto from 'crypto';

// Initialize Firebase Admin for emulator
if (getApps().length === 0) {
  initializeApp({
    projectId: 'supervision-fund-test',
  });
}

const db = getFirestore();
const auth = getAuth();

// Connect to emulators
process.env.FIRESTORE_EMULATOR_HOST = 'localhost:8080';
process.env.FIREBASE_AUTH_EMULATOR_HOST = 'localhost:9099';

// Password hashing - PBKDF2 matching Cloud Function (auth.ts)
const PBKDF2_ITERATIONS = 200000;
const KEY_LENGTH = 32;
const HASH_ALGORITHM = 'sha256';
const SALT_LENGTH = 16;

function generateSalt(): string {
  return crypto.randomBytes(SALT_LENGTH).toString('hex');
}

function hashPasswordPBKDF2(password: string, salt: string): string {
  return crypto.pbkdf2Sync(password, salt, PBKDF2_ITERATIONS, KEY_LENGTH, HASH_ALGORITHM).toString('hex');
}

// Frontend hash (SHA-256 with fixed salt) - for firestoreService direct access if needed
function hashPasswordFrontend(password: string): string {
  const data = password + 'supervision-fund-salt-2024';
  return crypto.createHash('sha256').update(data).digest('hex');
}

async function seedEmulator() {
  console.log('🌱 Seeding Firestore Emulator with test data...');

  const batch = db.batch();

  // Seed system_users with PBKDF2 hashes for Cloud Function login
  const users = [
    {
      id: 'usr-1',
      name: 'محمد محسن',
      username: 'm.mohsen',
      role: 'مدير الصندوق',
      group_id: null,
      group_name: 'جميع المجموعات',
      permissions: [
        'dashboard', 'members', 'groups', 'subscriptions', 'payments',
        'overdue', 'qittat', 'marriage-aid', 'expenses', 'reports',
        'users', 'settings'
      ],
      status: 'نشط',
      created_at: new Date('2022-01-10'),
    },
    {
      id: 'usr-2',
      name: 'أحمد عبدالله',
      username: 'a.abdullah',
      role: 'رئيس المجموعة',
      group_id: 'grp-2',
      group_name: 'مجموعة ذوي عبدالله',
      permissions: ['dashboard', 'members', 'groups', 'subscriptions', 'overdue'],
      status: 'نشط',
      created_at: new Date('2022-02-15'),
    },
    {
      id: 'usr-3',
      name: 'فهد علي',
      username: 'f.ali',
      role: 'رئيس المجموعة',
      group_id: 'grp-3',
      group_name: 'مجموعة ذوي علي',
      permissions: ['dashboard', 'members', 'groups', 'subscriptions', 'overdue'],
      status: 'نشط',
      created_at: new Date('2022-04-03'),
    },
    {
      id: 'usr-4',
      name: 'تركي عبدالله',
      username: 't.abdullah',
      role: 'مسؤول القطات',
      group_id: 'grp-5',
      group_name: 'مجموعة الشباب والناشئة',
      permissions: ['qittat'],
      status: 'نشط',
      created_at: new Date('2024-03-05'),
    },
    {
      id: 'usr-5',
      name: 'عبدالرحمن صالح',
      username: 'ab.saleh',
      role: 'رئيس المجموعة',
      group_id: 'grp-4',
      group_name: 'مجموعة ذوي صالح',
      permissions: ['dashboard', 'members', 'groups', 'subscriptions', 'overdue'],
      status: 'نشط',
      created_at: new Date('2023-01-15'),
    },
  ];

  for (const user of users) {
    const salt = generateSalt();
    const pbkdf2Hash = hashPasswordPBKDF2('password123', salt);
    
    batch.set(db.collection('system_users').doc(user.id), {
      ...user,
      password_hash: pbkdf2Hash, // Cloud Function login expects PBKDF2
      password_salt: salt,
    });
    batch.set(db.collection('user_credentials').doc(user.id), {
      password_hash: pbkdf2Hash,
      password_salt: salt,
      created_at: new Date(),
    });
    console.log(`  ✓ User: ${user.username} (${user.role})`);
  }

  // Seed groups
  const groups = [
    { id: 'grp-1', name: 'مجموعة أبناء محسن الأول', leader_id: 'mem-1', leader_user_id: 'usr-1', leader_name: 'محمد محسن', description: 'المجموعة الرئيسية لأبناء الفرع الأول ومتابعة اشتراكاتهم الشهرية.', created_at: new Date('2022-01-10') },
    { id: 'grp-2', name: 'مجموعة ذوي عبدالله', leader_id: 'mem-2', leader_user_id: 'usr-2', leader_name: 'أحمد عبدالله', description: 'تضم أبناء وأحفاد عبدالله وتنسق مساهماتهم السنوية والقطات.', created_at: new Date('2022-02-15') },
    { id: 'grp-3', name: 'مجموعة ذوي علي', leader_id: 'mem-5', leader_user_id: 'usr-3', leader_name: 'فهد علي', description: 'مجموعة فرع علي بن محسن لمتابعة السداد ومعونات الزواج.', created_at: new Date('2022-04-03') },
    { id: 'grp-4', name: 'مجموعة ذوي صالح', leader_id: 'mem-6', leader_user_id: 'usr-5', leader_name: 'عبدالرحمن صالح', description: 'تشمل أعضاء أسرة صالح وحفدته ضمن صندوق الإشراف.', created_at: new Date('2023-01-12') },
    { id: 'grp-5', name: 'مجموعة الشباب والناشئة', leader_id: 'mem-8', leader_user_id: null, leader_name: 'تركي عبدالله', description: 'مجموعة الأعضاء الجدد والشباب المنضمين حديثاً للصندوق.', created_at: new Date('2024-03-01') },
  ];

  for (const group of groups) {
    batch.set(db.collection('groups').doc(group.id), group);
    console.log(`  ✓ Group: ${group.name}`);
  }

  // Seed members (simplified - just a few for testing)
  const members = [
    { id: 'mem-1', serial: 1, name: 'عبدالله بن شاكر الشريف', national_id: '', birth_date: '', group_id: 'grp-1', group_name: 'مجموعة أبناء محسن الأول', join_date: '2026-11-25', member_status: 'نشط', subscription_status: 'متأخر', phone: '' },
    { id: 'mem-2', serial: 2, name: 'مازن عبدالله', national_id: '', birth_date: '', group_id: 'grp-1', group_name: 'مجموعة أبناء محسن الأول', join_date: '2026-11-25', member_status: 'نشط', subscription_status: 'متأخر', phone: '' },
    { id: 'mem-3', serial: 3, name: 'فهد عبدالله', national_id: '', birth_date: '', group_id: 'grp-1', group_name: 'مجموعة أبناء محسن الأول', join_date: '2026-11-25', member_status: 'نشط', subscription_status: 'متأخر', phone: '' },
    { id: 'mem-4', serial: 4, name: 'سلطان عبدالله', national_id: '', birth_date: '', group_id: 'grp-1', group_name: 'مجموعة أبناء محسن الأول', join_date: '2026-11-25', member_status: 'نشط', subscription_status: 'متأخر', phone: '' },
    { id: 'mem-5', serial: 5, name: 'فهد علي', national_id: '', birth_date: '', group_id: 'grp-3', group_name: 'مجموعة ذوي علي', join_date: '2026-11-25', member_status: 'نشط', subscription_status: 'متأخر', phone: '' },
    { id: 'mem-6', serial: 6, name: 'عبدالرحمن صالح', national_id: '', birth_date: '', group_id: 'grp-4', group_name: 'مجموعة ذوي صالح', join_date: '2026-11-25', member_status: 'نشط', subscription_status: 'متأخر', phone: '' },
    { id: 'mem-7', serial: 7, name: 'محمد صالح', national_id: '', birth_date: '', group_id: 'grp-4', group_name: 'مجموعة ذوي صالح', join_date: '2026-11-25', member_status: 'نشط', subscription_status: 'متأخر', phone: '' },
    { id: 'mem-8', serial: 8, name: 'تركي عبدالله', national_id: '', birth_date: '', group_id: 'grp-5', group_name: 'مجموعة الشباب والناشئة', join_date: '2026-11-25', member_status: 'نشط', subscription_status: 'متأخر', phone: '' },
  ];

  for (const member of members) {
    batch.set(db.collection('members').doc(member.id), {
      ...member,
      created_at: new Date(),
    });
    // Also seed member_directory
    batch.set(db.collection('member_directory').doc(member.id), {
      name: member.name,
      group_id: member.group_id,
      group_name: member.group_name,
      member_status: member.member_status,
      updated_at: new Date(),
    });
    console.log(`  ✓ Member: ${member.name} (${member.group_name})`);
  }

  // Seed year configs
  const yearConfigs = [
    { year: 1447, founding_fee: 50000, monthly_fee: 10000, months_count: 12 }, // 500 SAR founding, 100 SAR monthly
    { year: 1448, founding_fee: 50000, monthly_fee: 10000, months_count: 12 },
  ];

  for (const config of yearConfigs) {
    batch.set(db.collection('year_configs').doc(String(config.year)), config);
    console.log(`  ✓ Year Config: ${config.year}`);
  }

  // Seed fund settings
  batch.set(db.collection('fund_settings').doc('default'), {
    fund_name: 'صندوق الإشراف',
    sub_name: 'ذوي محسن',
    currency: 'ر.س',
    city: 'الرياض',
    notify_on_payment: true,
    notify_on_overdue: true,
    notify_on_marriage_aid: true,
    monthly_reminder_day: 25,
    compact_tables: false,
  });
  console.log(`  ✓ Fund Settings`);

  // Seed counters
  batch.set(db.collection('counters').doc('members_serial'), { value: 8 });
  console.log(`  ✓ Counters`);

  await batch.commit();
  console.log('✅ Emulator seeded successfully!');

  // Also create Firebase Auth users for custom token testing
  for (const user of users) {
    try {
      await auth.createUser({
        uid: user.id,
        email: `${user.username}@test.local`,
        password: 'password123',
        displayName: user.name,
        disabled: user.status !== 'نشط',
      });
      console.log(`  ✓ Auth User: ${user.username}`);
    } catch (e: any) {
      if (e.code !== 'auth/uid-already-exists') {
        console.warn(`  ⚠ Auth user ${user.username}: ${e.message}`);
      }
    }
  }
}

seedEmulator().catch(console.error);