const fs = require('fs');

const serviceAccountPath = './serviceAccountKey.json';
console.log('Reading service account from:', serviceAccountPath);

const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'));
console.log('Service account loaded:', serviceAccount.project_id, serviceAccount.client_email);

const admin = require('firebase-admin');

const credential = admin.cert(serviceAccount);
console.log('credential created:', !!credential);

admin.initializeApp({
  credential: admin.cert(serviceAccount),
  projectId: 'supervision-fund'
});

const { getAuth } = require('firebase-admin/auth');

async function createAuthUser() {
  const uid = 'v6RsUAUA4SOnOTie3wYaVsTiUfr1';
  const email = 'm.mohsen@supervision-fund.local';
  const password = 'password123';
  
  try {
    // Check if user exists
    let userRecord;
    try {
      userRecord = await getAuth().getUser(uid);
      console.log('User already exists in Firebase Auth:', userRecord.uid);
      
      // Update password
      await getAuth().updateUser(uid, { password: 'password123' });
      console.log('✅ Updated password for existing user');
    } catch (error) {
      if (error.code === 'auth/user-not-found') {
        // Create new user
        userRecord = await getAuth().createUser({
          uid: uid,
          email: 'm.mohsen@supervision-fund.local',
          password: 'password123',
          displayName: 'محمد محسن',
          emailVerified: true,
          disabled: false
        });
        console.log('✅ Created new Firebase Auth user:', userRecord.uid);
      } else {
        throw error;
      }
    }
    
    console.log('✅ Firebase Auth user ready!');
    console.log('UID:', uid);
    console.log('Email:', 'm.mohsen@supervision-fund.local');
    console.log('Password: password123');
    console.log('يمكنك الآن تسجيل الدخول بـ: m.mohsen / password123');
  } catch (error) {
    console.error('❌ خطأ:', error);
  }
  
  process.exit(0);
}

createAuthUser();