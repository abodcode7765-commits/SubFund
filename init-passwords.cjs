const { initializeApp, getApps } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const crypto = require('crypto');

// Initialize Firebase Admin for emulator
if (getApps().length === 0) {
  initializeApp({
    projectId: 'supervision-fund',
  });
}

const db = getFirestore();

// Connect to Firestore emulator
process.env.FIRESTORE_EMULATOR_HOST = 'localhost:8080';

async function hashPassword(password) {
  const data = Buffer.from(password + 'supervision-fund-salt-2024');
  const hash = crypto.createHash('sha256').update(data).digest('hex');
  return hash;
}

async function initializePasswords() {
  try {
    const usersRef = db.collection('system_users');
    const snap = await usersRef.get();
    
    if (snap.empty) {
      console.log('No users found');
      return;
    }

    const hash = await hashPassword('password123');
    const batch = db.batch();
    let count = 0;
    
    for (const doc of snap.docs) {
      const data = doc.data();
      if (!data.password_hash) {
        batch.update(doc.ref, { password_hash: hash, updated_at: FieldValue.serverTimestamp() });
        count++;
      }
    }
    
    if (count > 0) {
      await batch.commit();
      console.log(`Successfully initialized passwords for ${count} user(s)`);
    } else {
      console.log('All users already have password_hash');
    }
  } catch (error) {
    console.error('Error initializing passwords:', error);
  }
}

initializePasswords().then(() => process.exit(0)).catch(() => process.exit(1));