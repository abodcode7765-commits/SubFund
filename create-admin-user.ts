import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// PBKDF2 config (must match CustomAuthContext)
const PBKDF2_ITERATIONS = 100000;
const KEY_LENGTH = 256;
const HASH_ALGORITHM = 'sha256';

async function generateSalt(): Promise<string> {
  const crypto = await import('crypto');
  const salt = crypto.randomBytes(16);
  return salt.toString('hex');
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const crypto = await import('crypto');
  return new Promise((resolve, reject) => {
    crypto.pbkdf2(password, salt, PBKDF2_ITERATIONS, KEY_LENGTH / 8, HASH_ALGORITHM, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey.toString('hex'));
    });
  });
}

async function main() {
  // Check for service account key
  const keyPath = path.join(__dirname, 'serviceAccountKey.json');
  if (!fs.existsSync(keyPath)) {
    console.error('❌ serviceAccountKey.json not found in project root!');
    console.log('📥 Download from: https://console.firebase.google.com/project/supervision-fund/settings/serviceaccounts/adminsdk');
    process.exit(1);
  }

  const serviceAccount = JSON.parse(fs.readFileSync(keyPath, 'utf-8'));
  
  initializeApp({
    credential: cert(serviceAccount),
    projectId: serviceAccount.project_id,
  });

  const db = getFirestore();
  
  console.log('🔐 Creating/Updating admin user...');
  
  const password = 'password123';
  const salt = await generateSalt();
  const hash = await hashPassword(password, salt);
  
  const userData = {
    name: 'محمد محسن',
    username: 'm.mohsen',
    role: 'مدير الصندوق',
    status: 'نشط',
    groupName: 'جميع المجموعات',
    groupId: null,
    createdAt: '2022-01-10',
    password_salt: salt,
    password_hash: hash,
    permissions: [
      'dashboard', 'members', 'groups', 'subscriptions', 'payments',
      'overdue', 'qittat', 'marriage-aid', 'expenses', 'reports',
      'users', 'settings'
    ],
    created_at: FieldValue.serverTimestamp(),  // Use server timestamp for proper ordering
  };

  try {
    // Check if user already exists
    const existingQuery = await db.collection('system_users').where('username', '==', 'm.mohsen').limit(1).get();
    
    if (!existingQuery.empty) {
      // Update existing
      const docRef = existingQuery.docs[0].ref;
      await docRef.update(userData);
      console.log('✅ User updated successfully!');
      console.log('📄 Document ID:', docRef.id);
    } else {
      // Create new
      const docRef = await db.collection('system_users').add(userData);
      console.log('✅ User created successfully!');
      console.log('📄 Document ID:', docRef.id);
    }
    
    console.log('');
    console.log('🔑 Login credentials:');
    console.log('   Username: m.mohsen');
    console.log('   Password: password123');
    console.log('');
    console.log('🧪 Test with: npx playwright test tests/01-auth.spec.ts --project="iPhone 14 (WebKit)" --reporter=line');
  } catch (error) {
    console.error('❌ Error creating user:', error);
  }
}

main();