import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import * as fs from 'fs';

const serviceAccount = JSON.parse(fs.readFileSync('C:/Users/MOAD PC/Desktop/MyProjects/Supervision_Fund_mobile/serviceAccountKey.json', 'utf8'));

if (getApps().length === 0) {
  initializeApp({ credential: cert(serviceAccount), projectId: 'supervision-fund' });
}

const db = getFirestore();

async function checkUser() {
  const uid = 'v6RsUAUA4SOnOTie3wYaVsTiUfr1';
  const doc = await db.collection('system_users').doc(uid).get();
  if (doc.exists) {
    console.log('User document exists:', doc.id);
    console.log('Data:', JSON.stringify(doc.data(), null, 2));
  } else {
    console.log('User document NOT FOUND');
  }
}

checkUser();