const fs = require('fs');

// Read the service account key
const serviceAccountPath = './serviceAccountKey.json';
console.log('Reading service account from:', serviceAccountPath);

const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'));
console.log('Service account loaded:', serviceAccount.project_id, serviceAccount.client_email);

const admin = require('firebase-admin');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');

const credential = admin.cert(serviceAccount);
console.log('credential created:', !!credential);

admin.initializeApp({
  credential: admin.cert(serviceAccount),
  projectId: 'supervision-fund'
});

const db = require('firebase-admin/firestore').getFirestore();

async function createAdminUser() {
  const uid = 'v6RsUAUA4SOnOTie3wYaVsTiUfr1';
  
  const userData = {
    name: "محمد محسن",
    username: "m.mohsen",
    role: "مدير الصندوق",
    status: "نشط",
    group_id: null,
    group_name: "",
    permissions: [
      "dashboard", "members", "groups", "subscriptions",
      "payments", "overdue", "qittat", "marriage-aid",
      "expenses", "reports", "users", "settings",
      "audit-logs", "cash-transactions"
    ],
    must_change_password: false,
    created_at: FieldValue.serverTimestamp(),
    updated_at: FieldValue.serverTimestamp()
  };

  try {
    await require('firebase-admin/firestore').getFirestore().collection('system_users').doc('v6RsUAUA4SOnOTie3wYaVsTiUfr1').set(userData);
    console.log('✅ تم إنشاء المستخدم بنجاح!');
    console.log('UID:', 'v6RsUAUA4SOnOTie3wYaVsTiUfr1');
    console.log('يمكنك الآن تسجيل الدخول بـ: m.mohsen / password123');
  } catch (error) {
    console.error('❌ خطأ:', error);
  }
  
  process.exit(0);
}

createAdminUser();