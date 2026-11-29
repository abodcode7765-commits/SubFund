import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import * as fs from 'fs';

const serviceAccount = JSON.parse(fs.readFileSync('C:/Users/MOAD PC/Desktop/MyProjects/Supervision_Fund_mobile/serviceAccountKey.json', 'utf8'));

if (getApps().length === 0) {
  initializeApp({
    credential: cert(serviceAccount),
    projectId: 'supervision-fund',
  });
}

const auth = getAuth();

const users = [
  { uid: 'usr-1', email: 'm.mohsen@supervision-fund.local', password: 'password123', displayName: 'محمد محسن', disabled: false },
  { uid: 'usr-2', email: 'a.abdullah@supervision-fund.local', password: 'password123', displayName: 'أحمد عبدالله', disabled: false },
  { uid: 'usr-3', email: 'f.ali@supervision-fund.local', password: 'password123', displayName: 'فهد علي', disabled: false },
  { uid: 'usr-4', email: 't.abdullah@supervision-fund.local', password: 'password123', displayName: 'تركي عبدالله', disabled: false },
  { uid: 'usr-5', email: 'ab.saleh@supervision-fund.local', password: 'password123', displayName: 'عبدالرحمن صالح', disabled: false },
];

async function createUsers() {
  for (const user of users) {
    try {
      await auth.createUser({
        uid: user.uid,
        email: user.email,
        password: user.password,
        displayName: user.displayName,
        disabled: user.disabled,
      });
      console.log(`✅ Created: ${user.email}`);
    } catch (e: any) {
      if (e.code === 'auth/uid-already-exists') {
        console.log(`⏭️ Exists: ${user.email}`);
      } else {
        console.error(`❌ ${user.email}:`, e.message);
      }
    }
  }
  console.log('Done!');
}

createUsers();