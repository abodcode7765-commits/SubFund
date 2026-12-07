import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import crypto from 'crypto';

process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8081';

const app = getApps().length === 0 ? initializeApp({ projectId: 'supervision-fund' }) : getApps()[0];
const db = getFirestore(app);

const salt = crypto.randomBytes(16).toString('hex');
const password = 'password123';
const hash = crypto.pbkdf2Sync(password, salt, 100000, 32, 'sha256').toString('hex');

await db.collection('system_users').doc('test-user').set({
  name: 'Test User',
  username: 'testuser',
  role: 'مدير الصندوق',
  group_id: null,
  group_name: '',
  permissions: ['dashboard', 'members', 'subscriptions', 'payments', 'expenses', 'qittat', 'marriageAid', 'cashTransactions', 'overdue', 'reports', 'users', 'groups', 'settings', 'auditLogs'],
  status: 'نشط',
  password_salt: salt,
  password_hash: hash,
  must_change_password: false,
  created_at: new Date(),
  updated_at: new Date(),
});

console.log('Test user created: testuser / password123');
process.exit(0);