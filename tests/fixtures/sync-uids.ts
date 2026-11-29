import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import * as fs from 'fs';

const serviceAccount = JSON.parse(fs.readFileSync('C:/Users/MOAD PC/Desktop/MyProjects/Supervision_Fund_mobile/serviceAccountKey.json', 'utf8'));

if (getApps().length === 0) {
  initializeApp({
    credential: cert(serviceAccount),
    projectId: 'supervision-fund',
  });
}

const db = getFirestore();

// Map Firestore document IDs to Firebase Auth UIDs
const uidMap: Record<string, string> = {
  'usr-1': 'v6RsUAUA4SOnOTie3wYaVsTiUfr1', // m.mohsen
  'usr-2': 'Tp9lBU0J0nfqiyd3GpPw8RNaXkG3', // a.abdullah
  'usr-3': 'E7BROKiDaRgYmKsDOx7QQn6L9AB2', // f.ali
  'usr-4': 'SB37kqHbAocoQKpAL2gwRhISMw62', // t.abdullah
  'usr-5': 'SjSNFPfqSOQgAjyP9zQJCFu1TUY2', // ab.saleh
};

async function updateUids() {
  const batch = db.batch();
  
  for (const [oldUid, newUid] of Object.entries(uidMap)) {
    // Read old document
    const oldDoc = await db.collection('system_users').doc(oldUid).get();
    if (!oldDoc.exists) {
      console.log(`❌ Document ${oldUid} not found`);
      continue;
    }
    
    const data = oldDoc.data();
    
    // Create new document with new UID
    batch.set(db.collection('system_users').doc(newUid), {
      ...data,
      firebase_uid: newUid,
    });
    
    // Delete old document
    batch.delete(db.collection('system_users').doc(oldUid));
    
    console.log(`✅ Mapped ${oldUid} → ${newUid} (${data?.username})`);
  }
  
  await batch.commit();
  console.log('Done!');
}

updateUids();