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
  { uid: 'v6RsUAUA4SOnOTie3wYaVsTiUfr1', email: 'm.mohsen@supervision-fund.local', password: 'password123' },
  { uid: 'Tp9lBU0J0nfqiyd3GpPw8RNaXkG3', email: 'a.abdullah@supervision-fund.local', password: 'password123' },
  { uid: 'E7BROKiDaRgYmKsDOx7QQn6L9AB2', email: 'f.ali@supervision-fund.local', password: 'password123' },
  { uid: 'SB37kqHbAocoQKpAL2gwRhISMw62', email: 't.abdullah@supervision-fund.local', password: 'password123' },
  { uid: 'SjSNFPfqSOQgAjyP9zQJCFu1TUY2', email: 'ab.saleh@supervision-fund.local', password: 'password123' },
];

async function updateUsers() {
  for (const user of users) {
    try {
      await auth.updateUser(user.uid, {
        password: user.password,
      });
      console.log(`✅ Updated password: ${user.email} (${user.uid})`);
    } catch (e: any) {
      console.error(`❌ ${user.email}:`, e.message);
    }
  }
  console.log('Done!');
}

updateUsers();