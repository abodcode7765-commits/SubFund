// Create test user script - run with: node create-test-user.js
const crypto = require('crypto');

// PBKDF2 config (must match CustomAuthContext)
const PBKDF2_ITERATIONS = 100000;
const KEY_LENGTH = 256;
const HASH_ALGORITHM = 'SHA-256';

async function generateSalt() {
  const salt = crypto.randomBytes(16);
  return salt.toString('hex');
}

async function hashPassword(password, salt) {
  return new Promise((resolve, reject) => {
    crypto.pbkdf2(password, salt, PBKDF2_ITERATIONS, KEY_LENGTH / 8, HASH_ALGORITHM, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey.toString('hex'));
    });
  });
}

async function createTestUser() {
  const password = 'password123';
  const salt = await generateSalt();
  const hash = await hashPassword(password, salt);
  
  console.log('=== TEST USER CREDENTIALS ===');
  console.log('Username: admin');
  console.log('Password: password123');
  console.log('Salt:', salt);
  console.log('Hash:', hash);
  console.log('');
  console.log('=== FIRESTORE DOCUMENT ===');
  console.log('Collection: system_users');
  console.log('Document ID: admin-user-001 (or use auto-id)');
  console.log('Data:');
  console.log(JSON.stringify({
    name: 'مدير الصندوق',
    username: 'admin',
    role: 'مدير الصندوق',
    status: 'نشط',
    permissions: [
      'dashboard', 'members', 'groups', 'subscriptions', 'payments',
      'overdue', 'qittat', 'marriage-aid', 'expenses', 'reports',
      'users', 'settings'
    ],
    groupName: 'جميع المجموعات',
    groupId: null,
    createdAt: new Date().toISOString().split('T')[0],
    password_salt: salt,
    password_hash: hash
  }, null, 2));
}

createTestUser();