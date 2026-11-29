const fs = require('fs');
const serviceAccount = JSON.parse(fs.readFileSync('./serviceAccountKey.json', 'utf8'));
console.log('Service account loaded:', serviceAccount.project_id, serviceAccount.client_email);

const admin = require('firebase-admin');
const credential = admin.cert(serviceAccount);
console.log('credential created:', !!credential);

admin.initializeApp({
  credential: admin.cert(serviceAccount),
  projectId: 'supervision-fund'
});

const { getFirestore } = require('firebase-admin/firestore');
const db = getFirestore();

async function checkUser() {
  const uid = 'v6RsUAUA4SOnOTie3wYaVsTiUfr1';
  try {
    const doc = await db.collection('system_users').doc(uid).get();
    if (doc.exists) {
      console.log('✅ User document exists:', JSON.stringify(doc.data(), null, 2));
    } else {
      console.log('❌ User document NOT found!');
    }
  } catch (error) {
    console.error('❌ Error:', error);
  }
  process.exit(0);
}

checkUser();