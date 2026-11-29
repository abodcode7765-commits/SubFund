// Set emulator env BEFORE importing firebase-admin
process.env.FIRESTORE_EMULATOR_HOST = 'localhost:8080';
process.env.GCLOUD_PROJECT = 'supervision-fund';

const { initializeApp, getApps } = require('firebase-admin/app');
const { getFirestore, Timestamp } = require('firebase-admin/firestore');
const crypto = require('crypto');

// Initialize Firebase Admin for emulator
if (getApps().length === 0) {
  initializeApp({
    projectId: 'supervision-fund',
  });
}

const db = getFirestore();

async function hashPassword(password) {
  const data = Buffer.from(password + 'supervision-fund-salt-2024');
  const hash = crypto.createHash('sha256').update(data).digest('hex');
  return hash;
}

async function seedSystemUsers() {
  const hash = await hashPassword('password123');
  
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
        'overdue', 'qittat', 'marriage-aid', 'expenses', 'reports', 'users', 'settings'
      ],
      status: 'نشط',
      created_at: Timestamp.fromDate(new Date('2022-01-10')),
      password_hash: hash,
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
      created_at: Timestamp.fromDate(new Date('2022-02-15')),
      password_hash: hash,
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
      created_at: Timestamp.fromDate(new Date('2024-04-03')),
      password_hash: hash,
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
      created_at: Timestamp.fromDate(new Date('2024-03-05')),
      password_hash: hash,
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
      created_at: Timestamp.fromDate(new Date('2023-01-15')),
      password_hash: hash,
    },
  ];

  const batch = db.batch();
  
  for (const user of users) {
    const userRef = db.collection('system_users').doc(user.id);
    batch.set(userRef, user);
  }
  
  await batch.commit();
  console.log('System users seeded successfully!');
}

seedSystemUsers().then(() => process.exit(0)).catch(err => {
  console.error(err);
  process.exit(1);
});