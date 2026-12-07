const { initializeApp, cert, getApps } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const serviceAccount = require('./serviceAccountKey.json');

if (!getApps().length) {
  initializeApp({
    credential: cert(serviceAccount)
  });
}

const db = getFirestore();

async function fixUserDocument() {
  const uid = 'Y8hPupx6XvYAML9LPbs2JEGmnGB3';
  
  // Find a group
  const groupsSnap = await db.collection('groups').limit(1).get();
  let groupId = '';
  if (!groupsSnap.empty) {
    groupId = groupsSnap.docs[0].id;
    console.log('Found group:', groupId);
  }
  
  const userData = {
    id: uid,
    username: 'abod',
    name: 'أبود',
    role: 'رئيس المجموعة',
    status: 'نشط',
    group_id: groupId,
    permissions: ['dashboard', 'members', 'groups', 'subscriptions', 'overdue', 'reports'],
    firebase_auth_email: 'abod+migrated@supervision-fund.local',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };
  
  await db.collection('system_users').doc(uid).set(userData);
  console.log('✅ Fixed system_users document for:', uid);
  console.log('Data:', JSON.stringify(userData, null, 2));
  
  process.exit(0);
}

fixUserDocument().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});