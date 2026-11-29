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

async function listUsers() {
  const list = await auth.listUsers(100);
  for (const user of list.users) {
    console.log(`UID: ${user.uid}, Email: ${user.email}, DisplayName: ${user.displayName}`);
  }
}

listUsers();