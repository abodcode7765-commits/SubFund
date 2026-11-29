import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore, FieldValue, WriteBatch } from 'firebase-admin/firestore';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import * as crypto from 'crypto';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// PBKDF2 config (must match CustomAuthContext)
const PBKDF2_ITERATIONS = 100000;
const KEY_LENGTH = 256;
const HASH_ALGORITHM = 'sha256';

async function generateSalt(): Promise<string> {
  const salt = crypto.randomBytes(16);
  return salt.toString('hex');
}

async function hashPassword(password: string, salt: string): Promise<string> {
  return new Promise((resolve, reject) => {
    crypto.pbkdf2(password, salt, PBKDF2_ITERATIONS, KEY_LENGTH / 8, HASH_ALGORITHM, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey.toString('hex'));
    });
  });
}

async function main() {
  // Check for service account key
  const keyPath = path.join(__dirname, 'serviceAccountKey.json');
  if (!fs.existsSync(keyPath)) {
    console.error('❌ serviceAccountKey.json not found in project root!');
    console.log('📥 Download from: https://console.firebase.google.com/project/supervision-fund/settings/serviceaccounts/adminsdk');
    process.exit(1);
  }

  const serviceAccount = JSON.parse(fs.readFileSync(keyPath, 'utf-8'));
  
  initializeApp({
    credential: cert(serviceAccount),
    projectId: serviceAccount.project_id,
  });

  const db = getFirestore();
  
  console.log('🚀 Starting Firestore population...\n');

  // ============================================
  // 1. SYSTEM USERS (with hashed passwords)
  // ============================================
  console.log('📝 Creating system_users...');
  const users = [
    {
      id: 'usr-1',
      name: 'محمد محسن',
      username: 'm.mohsen',
      role: 'مدير الصندوق',
      groupName: 'جميع المجموعات',
      groupId: null,
      permissions: ['dashboard','members','groups','subscriptions','payments','overdue','qittat','marriage-aid','expenses','reports','users','settings'],
      status: 'نشط',
      createdAt: '2022-01-10',
    },
    {
      id: 'usr-2',
      name: 'أحمد عبدالله',
      username: 'a.abdullah',
      role: 'رئيس المجموعة',
      groupId: 'grp-2',
      groupName: 'مجموعة ذوي عبدالله',
      permissions: ['dashboard','members','groups','subscriptions','overdue'],
      status: 'نشط',
      createdAt: '2022-02-15',
    },
    {
      id: 'usr-3',
      name: 'فهد علي',
      username: 'f.ali',
      role: 'رئيس المجموعة',
      groupId: 'grp-3',
      groupName: 'مجموعة ذوي علي',
      permissions: ['dashboard','members','groups','subscriptions','overdue'],
      status: 'نشط',
      createdAt: '2022-04-03',
    },
    {
      id: 'usr-4',
      name: 'تركي عبدالله',
      username: 't.abdullah',
      role: 'مسؤول القطات',
      groupId: 'grp-5',
      groupName: 'مجموعة الشباب والناشئة',
      permissions: ['qittat'],
      status: 'نشط',
      createdAt: '2024-03-05',
    },
    {
      id: 'usr-5',
      name: 'عبدالرحمن صالح',
      username: 'ab.saleh',
      role: 'رئيس المجموعة',
      groupId: 'grp-4',
      groupName: 'مجموعة ذوي صالح',
      permissions: ['dashboard','members','groups','subscriptions','overdue'],
      status: 'نشط',
      createdAt: '2023-01-15',
    },
  ];

  const batch = db.batch();
  
  for (const user of users) {
    const salt = await generateSalt();
    const hash = await hashPassword('password123', salt);
    
    const userData = {
      name: user.name,
      username: user.username,
      role: user.role,
      group_id: user.groupId,
      group_name: user.groupName,
      permissions: user.permissions,
      status: user.status,
      created_at: FieldValue.serverTimestamp(),
      password_salt: salt,
      password_hash: hash,
    };
    
    batch.set(db.collection('system_users').doc(user.id), userData);
  }
  
  await batch.commit();
  console.log(`✅ ${users.length} system users created`);

  // ============================================
  // 2. GROUPS
  // ============================================
  console.log('📝 Creating groups...');
  const groups = [
    { id: 'grp-1', name: 'مجموعة أبناء محسن الأول', leader_id: 'mem-1', leader_user_id: 'usr-1', leader_name: 'محمد محسن', description: 'المجموعة الرئيسية لأبناء الفرع الأول ومتابعة اشتراكاتهم الشهرية.', created_at: FieldValue.serverTimestamp() },
    { id: 'grp-2', name: 'مجموعة ذوي عبدالله', leader_id: 'mem-2', leader_user_id: 'usr-2', leader_name: 'أحمد عبدالله', description: 'تضم أبناء وأحفاد عبدالله وتنسق مساهماتهم السنوية والقطات.', created_at: FieldValue.serverTimestamp() },
    { id: 'grp-3', name: 'مجموعة ذوي علي', leader_id: 'mem-5', leader_user_id: 'usr-3', leader_name: 'فهد علي', description: 'مجموعة فرع علي بن محسن لمتابعة السداد ومعونات الزواج.', created_at: FieldValue.serverTimestamp() },
    { id: 'grp-4', name: 'مجموعة ذوي صالح', leader_id: 'mem-6', leader_user_id: 'usr-5', leader_name: 'عبدالرحمن صالح', description: 'تشمل أعضاء أسرة صالح وحفدته ضمن صندوق الإشراف.', created_at: FieldValue.serverTimestamp() },
    { id: 'grp-5', name: 'مجموعة الشباب والناشئة', leader_id: 'mem-8', leader_user_id: null, leader_name: 'تركي عبدالله', description: 'مجموعة الأعضاء الجدد والشباب المنضمين حديثاً للصندوق.', created_at: FieldValue.serverTimestamp() },
  ];

  const groupBatch = db.batch();
  for (const g of groups) {
    groupBatch.set(db.collection('groups').doc(g.id), g);
  }
  await groupBatch.commit();
  console.log(`✅ ${groups.length} groups created`);

  // ============================================
  // 3. MEMBERS
  // ============================================
  console.log('📝 Creating members...');
  const members = [
    { id: 'mem-1', serial: 1, name: 'محمد محسن', national_id: '1045829104', birth_date: '1978-05-14', group_id: 'grp-1', group_name: 'مجموعة أبناء محسن الأول', join_date: '2022-01-10', member_status: 'نشط', subscription_status: 'مسدد' },
    { id: 'mem-2', serial: 2, name: 'أحمد عبدالله', national_id: '1062918473', birth_date: '1982-11-22', group_id: 'grp-2', group_name: 'مجموعة ذوي عبدالله', join_date: '2022-02-15', member_status: 'نشط', subscription_status: 'مسدد' },
    { id: 'mem-3', serial: 3, name: 'خالد محمد', national_id: '1089347120', birth_date: '1991-03-08', group_id: 'grp-1', group_name: 'مجموعة أبناء محسن الأول', join_date: '2022-03-01', member_status: 'نشط', subscription_status: 'متأخر' },
    { id: 'mem-4', serial: 4, name: 'عبدالله حسن', national_id: '1053928174', birth_date: '1986-08-19', group_id: 'grp-2', group_name: 'مجموعة ذوي عبدالله', join_date: '2022-04-12', member_status: 'نشط', subscription_status: 'مسدد جزئياً' },
    { id: 'mem-5', serial: 5, name: 'فهد علي', national_id: '1038471925', birth_date: '1975-12-03', group_id: 'grp-3', group_name: 'مجموعة ذوي علي', join_date: '2022-04-03', member_status: 'نشط', subscription_status: 'مسدد' },
    { id: 'mem-6', serial: 6, name: 'عبدالرحمن صالح', national_id: '1074920183', birth_date: '1980-07-27', group_id: 'grp-4', group_name: 'مجموعة ذوي صالح', join_date: '2023-01-12', member_status: 'نشط', subscription_status: 'مسدد' },
    { id: 'mem-7', serial: 7, name: 'ناصر أحمد', national_id: '1094827163', birth_date: '1995-01-30', group_id: 'grp-2', group_name: 'مجموعة ذوي عبدالله', join_date: '2023-05-18', member_status: 'نشط', subscription_status: 'متأخر' },
    { id: 'mem-8', serial: 8, name: 'تركي عبدالله', national_id: '1081726354', birth_date: '1993-09-11', group_id: 'grp-5', group_name: 'مجموعة الشباب والناشئة', join_date: '2024-03-01', member_status: 'نشط', subscription_status: 'مسدد' },
    { id: 'mem-9', serial: 9, name: 'سعد عبدالعزيز', national_id: '1068273645', birth_date: '1988-04-16', group_id: 'grp-3', group_name: 'مجموعة ذوي علي', join_date: '2023-08-22', member_status: 'نشط', subscription_status: 'متأخر' },
    { id: 'mem-10', serial: 10, name: 'سلطان فهد', national_id: '1102938475', birth_date: '1998-06-25', group_id: 'grp-3', group_name: 'مجموعة ذوي علي', join_date: '2024-01-15', member_status: 'نشط', subscription_status: 'مسدد جزئياً' },
    { id: 'mem-11', serial: 11, name: 'سلمان صالح', national_id: '1078291034', birth_date: '1984-10-09', group_id: 'grp-4', group_name: 'مجموعة ذوي صالح', join_date: '2023-02-19', member_status: 'نشط', subscription_status: 'مسدد' },
    { id: 'mem-12', serial: 12, name: 'فيصل عبدالرحمن', national_id: '1112839405', birth_date: '2000-02-14', group_id: 'grp-4', group_name: 'مجموعة ذوي صالح', join_date: '2024-06-05', member_status: 'نشط', subscription_status: 'متأخر' },
    { id: 'mem-13', serial: 13, name: 'بندر محسن', national_id: '1058291046', birth_date: '1987-12-20', group_id: 'grp-1', group_name: 'مجموعة أبناء محسن الأول', join_date: '2022-06-14', member_status: 'نشط', subscription_status: 'مسدد' },
    { id: 'mem-14', serial: 14, name: 'مشعل تركي', national_id: '1123948571', birth_date: '2001-07-04', group_id: 'grp-5', group_name: 'مجموعة الشباب والناشئة', join_date: '2025-01-11', member_status: 'نشط', subscription_status: 'مسدد جزئياً' },
    { id: 'mem-15', serial: 15, name: 'ماجد حسن', national_id: '1067382910', birth_date: '1989-05-29', group_id: 'grp-2', group_name: 'مجموعة ذوي عبدالله', join_date: '2023-11-03', member_status: 'نشط', subscription_status: 'مسدد' },
    { id: 'mem-16', serial: 16, name: 'يزيد خالد', national_id: '1130294856', birth_date: '2002-09-17', group_id: 'grp-5', group_name: 'مجموعة الشباب والناشئة', join_date: '2026-09-02', member_status: 'نشط', subscription_status: 'مسدد' },
  ];

  const memberBatch = db.batch();
  for (const m of members) {
    memberBatch.set(db.collection('members').doc(m.id), m);
  }
  await memberBatch.commit();
  console.log(`✅ ${members.length} members created`);

  // ============================================
  // 4. YEAR CONFIGS
  // ============================================
  console.log('📝 Creating year_configs...');
  const yearConfigs = Array.from({ length: 10 }, (_, idx) => ({
    id: String(2026 + idx),
    year: 2026 + idx,
    founding_fee: 200,
    monthly_fee: 50,
    months_count: 12,
  }));

  const yearBatch = db.batch();
  for (const yc of yearConfigs) {
    yearBatch.set(db.collection('year_configs').doc(yc.id), yc);
  }
  await yearBatch.commit();
  console.log(`✅ ${yearConfigs.length} year configs created`);

  // ============================================
  // 5. SUBSCRIPTIONS (MemberYearSubscription)
  // ============================================
  console.log('📝 Creating member_subscriptions...');
  
  const paidAll12 = Array(12).fill('paid');
  const paidAll12Amounts = Array(12).fill(50 * 100);
  
  const partialPattern = ['paid','paid','paid','paid','paid','paid','paid','partial','overdue','overdue','overdue','overdue'];
  const partialAmounts = [50*100,50*100,50*100,50*100,50*100,50*100,50*100,25*100,0,0,0,0];
  
  const overduePatternA = ['paid','paid','paid','paid','paid','overdue','overdue','overdue','overdue','overdue','overdue','overdue'];
  const overdueAmountsA = [50*100,50*100,50*100,50*100,50*100,0,0,0,0,0,0,0];
  
  const overduePatternB = ['paid','paid','paid','overdue','overdue','overdue','overdue','overdue','overdue','overdue','overdue','overdue'];
  const overdueAmountsB = [50*100,50*100,50*100,0,0,0,0,0,0,0,0,0];

  const subscriptions = [];
  
  // 2026 subscriptions based on member status
  for (const m of members) {
    let sub: any = { member_id: m.id, year: 2026 };
    if (m.subscription_status === 'مسدد') {
      sub = { ...sub, founding_status: 'paid', founding_paid_halalas: 200 * 100, months: [...paidAll12], month_paid_halalas: [...paidAll12Amounts] };
    } else if (m.subscription_status === 'مسدد جزئياً') {
      sub = { ...sub, founding_status: 'paid', founding_paid_halalas: 200 * 100, months: [...partialPattern], month_paid_halalas: [...partialAmounts] };
    } else {
      const isPatternA = m.id === 'mem-3' || m.id === 'mem-9';
      sub = { 
        ...sub, 
        founding_status: isPatternA ? 'paid' : 'overdue', 
        founding_paid_halalas: isPatternA ? 200 * 100 : 0, 
        months: isPatternA ? [...overduePatternA] : [...overduePatternB], 
        month_paid_halalas: isPatternA ? [...overdueAmountsA] : [...overdueAmountsB] 
      };
    }
    subscriptions.push(sub);
  }
  
  // 2027-2035 default subscriptions
  for (let year = 2027; year <= 2035; year++) {
    for (const m of members) {
      subscriptions.push({
        member_id: m.id,
        year,
        founding_status: 'upcoming',
        founding_paid_halalas: 0,
        months: Array(12).fill('upcoming'),
        month_paid_halalas: Array(12).fill(0),
      });
    }
  }

  const subBatch = db.batch();
  for (const s of subscriptions) {
    const docId = `${s.member_id}_${s.year}`;
    subBatch.set(db.collection('member_subscriptions').doc(docId), s);
  }
  await subBatch.commit();
  console.log(`✅ ${subscriptions.length} subscriptions created`);

  // ============================================
  // 6. PAYMENTS
  // ============================================
  console.log('📝 Creating payments...');
  const payments = [
    { id: 'pay-1', member_id: 'mem-1', member_name: 'محمد محسن', national_id: '1045829104', group_id: 'grp-1', group_name: 'مجموعة أبناء محسن الأول', year: 2026, months_label: 'رسوم التأسيس + يناير - ديسمبر', allocated_to_founding_halalas: 200 * 100, allocated_month_indices: [0,1,2,3,4,5,6,7,8,9,10,11], due_halalas_snapshot: 800 * 100, amount_halalas: 800 * 100, remaining_halalas_snapshot: 0, payment_method: 'تحويل بنكي', date: '2026-11-12', status: 'مكتمل', notes: 'سداد اشتراك السنة المالية 2026 بالكامل عبر التحويل البنكي.', idempotency_key: 'pay-1', created_at: FieldValue.serverTimestamp() },
    { id: 'pay-2', member_id: 'mem-2', member_name: 'أحمد عبدالله', national_id: '1062918473', group_id: 'grp-2', group_name: 'مجموعة ذوي عبدالله', year: 2026, months_label: 'رسوم التأسيس + يناير - ديسمبر', allocated_to_founding_halalas: 200 * 100, allocated_month_indices: [0,1,2,3,4,5,6,7,8,9,10,11], due_halalas_snapshot: 800 * 100, amount_halalas: 800 * 100, remaining_halalas_snapshot: 0, payment_method: 'تحويل بنكي', date: '2026-11-10', status: 'مكتمل', notes: 'سداد سنوي كامل.', idempotency_key: 'pay-2', created_at: FieldValue.serverTimestamp() },
    { id: 'pay-3', member_id: 'mem-5', member_name: 'فهد علي', national_id: '1038471925', group_id: 'grp-3', group_name: 'مجموعة ذوي علي', year: 2026, months_label: 'رسوم التأسيس + يناير - ديسمبر', allocated_to_founding_halalas: 200 * 100, allocated_month_indices: [0,1,2,3,4,5,6,7,8,9,10,11], due_halalas_snapshot: 800 * 100, amount_halalas: 800 * 100, remaining_halalas_snapshot: 0, payment_method: 'نقدي', date: '2026-11-08', status: 'مكتمل', notes: 'سداد كامل لمستحقات سنة 2026.', idempotency_key: 'pay-3', created_at: FieldValue.serverTimestamp() },
    { id: 'pay-4', member_id: 'mem-6', member_name: 'عبدالرحمن صالح', national_id: '1074920183', group_id: 'grp-4', group_name: 'مجموعة ذوي صالح', year: 2026, months_label: 'رسوم التأسيس + يناير - ديسمبر', allocated_to_founding_halalas: 200 * 100, allocated_month_indices: [0,1,2,3,4,5,6,7,8,9,10,11], due_halalas_snapshot: 800 * 100, amount_halalas: 800 * 100, remaining_halalas_snapshot: 0, payment_method: 'نقدي', date: '2026-11-05', status: 'مكتمل', notes: 'تم استلام المبلغ عن طريق رئيس المجموعة.', idempotency_key: 'pay-4', created_at: FieldValue.serverTimestamp() },
    { id: 'pay-5', member_id: 'mem-4', member_name: 'عبدالله حسن', national_id: '1053928174', group_id: 'grp-2', group_name: 'مجموعة ذوي عبدالله', year: 2026, months_label: 'رسوم التأسيس + يناير - أغسطس (دفعة جزئية)', allocated_to_founding_halalas: 200 * 100, allocated_month_indices: [0,1,2,3,4,5,6,7], due_halalas_snapshot: 800 * 100, amount_halalas: 575 * 100, remaining_halalas_snapshot: 225 * 100, payment_method: 'تحويل بنكي', date: '2026-11-02', status: 'مدفوع جزئياً', notes: 'سداد رسوم التأسيس و7 أشهر ونصف شهر أغسطس.', idempotency_key: 'pay-5', created_at: FieldValue.serverTimestamp() },
    { id: 'pay-6', member_id: 'mem-8', member_name: 'تركي عبدالله', national_id: '1081726354', group_id: 'grp-5', group_name: 'مجموعة الشباب والناشئة', year: 2026, months_label: 'رسوم التأسيس + يناير - ديسمبر', allocated_to_founding_halalas: 200 * 100, allocated_month_indices: [0,1,2,3,4,5,6,7,8,9,10,11], due_halalas_snapshot: 800 * 100, amount_halalas: 800 * 100, remaining_halalas_snapshot: 0, payment_method: 'تحويل بنكي', date: '2026-10-28', status: 'مكتمل', notes: 'سداد سنوي كامل.', idempotency_key: 'pay-6', created_at: FieldValue.serverTimestamp() },
    { id: 'pay-7', member_id: 'mem-10', member_name: 'سلطان فهد', national_id: '1102938475', group_id: 'grp-3', group_name: 'مجموعة ذوي علي', year: 2026, months_label: 'رسوم التأسيس + يناير - أغسطس (دفعة جزئية)', allocated_to_founding_halalas: 200 * 100, allocated_month_indices: [0,1,2,3,4,5,6,7], due_halalas_snapshot: 800 * 100, amount_halalas: 575 * 100, remaining_halalas_snapshot: 225 * 100, payment_method: 'تحويل بنكي', date: '2026-10-25', status: 'مدفوع جزئياً', notes: 'دفعة جزئية على أن يُستكمل الباقي لاحقاً.', idempotency_key: 'pay-7', created_at: FieldValue.serverTimestamp() },
    { id: 'pay-8', member_id: 'mem-11', member_name: 'سلمان صالح', national_id: '1078291034', group_id: 'grp-4', group_name: 'مجموعة ذوي صالح', year: 2026, months_label: 'رسوم التأسيس + يناير - ديسمبر', allocated_to_founding_halalas: 200 * 100, allocated_month_indices: [0,1,2,3,4,5,6,7,8,9,10,11], due_halalas_snapshot: 800 * 100, amount_halalas: 800 * 100, remaining_halalas_snapshot: 0, payment_method: 'تحويل بنكي', date: '2026-10-24', status: 'مكتمل', notes: 'حوالة بنكية رقم 88421.', idempotency_key: 'pay-8', created_at: FieldValue.serverTimestamp() },
    { id: 'pay-9', member_id: 'mem-13', member_name: 'بندر محسن', national_id: '1058291046', group_id: 'grp-1', group_name: 'مجموعة أبناء محسن الأول', year: 2026, months_label: 'رسوم التأسيس + يناير - ديسمبر', allocated_to_founding_halalas: 200 * 100, allocated_month_indices: [0,1,2,3,4,5,6,7,8,9,10,11], due_halalas_snapshot: 800 * 100, amount_halalas: 800 * 100, remaining_halalas_snapshot: 0, payment_method: 'تحويل بنكي', date: '2026-09-18', status: 'مكتمل', notes: 'سداد سنوي كامل.', idempotency_key: 'pay-9', created_at: FieldValue.serverTimestamp() },
    { id: 'pay-10', member_id: 'mem-14', member_name: 'مشعل تركي', national_id: '1123948571', group_id: 'grp-5', group_name: 'مجموعة الشباب والناشئة', year: 2026, months_label: 'رسوم التأسيس + يناير - أغسطس (دفعة جزئية)', allocated_to_founding_halalas: 200 * 100, allocated_month_indices: [0,1,2,3,4,5,6,7], due_halalas_snapshot: 800 * 100, amount_halalas: 575 * 100, remaining_halalas_snapshot: 225 * 100, payment_method: 'تحويل بنكي', date: '2026-09-10', status: 'مدفوع جزئياً', notes: 'سداد جزئي.', idempotency_key: 'pay-10', created_at: FieldValue.serverTimestamp() },
    { id: 'pay-11', member_id: 'mem-15', member_name: 'ماجد حسن', national_id: '1067382910', group_id: 'grp-2', group_name: 'مجموعة ذوي عبدالله', year: 2026, months_label: 'رسوم التأسيس + يناير - ديسمبر', allocated_to_founding_halalas: 200 * 100, allocated_month_indices: [0,1,2,3,4,5,6,7,8,9,10,11], due_halalas_snapshot: 800 * 100, amount_halalas: 800 * 100, remaining_halalas_snapshot: 0, payment_method: 'تحويل بنكي', date: '2026-08-14', status: 'مكتمل', notes: 'سداد سنوي كامل.', idempotency_key: 'pay-11', created_at: FieldValue.serverTimestamp() },
    { id: 'pay-12', member_id: 'mem-16', member_name: 'يزيد خالد', national_id: '1130294856', group_id: 'grp-5', group_name: 'مجموعة الشباب والناشئة', year: 2026, months_label: 'رسوم التأسيس + يناير - ديسمبر', allocated_to_founding_halalas: 200 * 100, allocated_month_indices: [0,1,2,3,4,5,6,7,8,9,10,11], due_halalas_snapshot: 800 * 100, amount_halalas: 800 * 100, remaining_halalas_snapshot: 0, payment_method: 'تحويل بنكي', date: '2026-09-05', status: 'مكتمل', notes: 'سداد كامل عند الانضمام.', idempotency_key: 'pay-12', created_at: FieldValue.serverTimestamp() },
    { id: 'pay-13', member_id: 'mem-3', member_name: 'خالد محمد', national_id: '1089347120', group_id: 'grp-1', group_name: 'مجموعة أبناء محسن الأول', year: 2026, months_label: 'رسوم التأسيس + يناير - مايو (دفعة جزئية)', allocated_to_founding_halalas: 200 * 100, allocated_month_indices: [0,1,2,3,4], due_halalas_snapshot: 800 * 100, amount_halalas: 450 * 100, remaining_halalas_snapshot: 350 * 100, payment_method: 'نقدي', date: '2026-05-20', status: 'مدفوع جزئياً', notes: 'سداد رسوم التأسيس و5 أشهر.', idempotency_key: 'pay-13', created_at: FieldValue.serverTimestamp() },
    { id: 'pay-14', member_id: 'mem-9', member_name: 'سعد عبدالعزيز', national_id: '1068273645', group_id: 'grp-3', group_name: 'مجموعة ذوي علي', year: 2026, months_label: 'رسوم التأسيس + يناير - مايو (دفعة جزئية)', allocated_to_founding_halalas: 200 * 100, allocated_month_indices: [0,1,2,3,4], due_halalas_snapshot: 800 * 100, amount_halalas: 450 * 100, remaining_halalas_snapshot: 350 * 100, payment_method: 'تحويل بنكي', date: '2026-05-11', status: 'مدفوع جزئياً', notes: 'سداد رسوم التأسيس و5 أشهر.', idempotency_key: 'pay-14', created_at: FieldValue.serverTimestamp() },
    { id: 'pay-15', member_id: 'mem-7', member_name: 'ناصر أحمد', national_id: '1094827163', group_id: 'grp-2', group_name: 'مجموعة ذوي عبدالله', year: 2026, months_label: 'يناير - مارس (دفعة جزئية)', allocated_to_founding_halalas: 0, allocated_month_indices: [0,1,2], due_halalas_snapshot: 800 * 100, amount_halalas: 150 * 100, remaining_halalas_snapshot: 650 * 100, payment_method: 'نقدي', date: '2026-03-19', status: 'مدفوع جزئياً', notes: 'سداد 3 أشهر الأولى فقط.', idempotency_key: 'pay-15', created_at: FieldValue.serverTimestamp() },
    { id: 'pay-16', member_id: 'mem-12', member_name: 'فيصل عبدالرحمن', national_id: '1112839405', group_id: 'grp-4', group_name: 'مجموعة ذوي صالح', year: 2026, months_label: 'يناير - مارس (دفعة جزئية)', allocated_to_founding_halalas: 0, allocated_month_indices: [0,1,2], due_halalas_snapshot: 800 * 100, amount_halalas: 150 * 100, remaining_halalas_snapshot: 650 * 100, payment_method: 'نقدي', date: '2026-03-15', status: 'مدفوع جزئياً', notes: 'سداد 3 أشهر الأولى فقط.', idempotency_key: 'pay-16', created_at: FieldValue.serverTimestamp() },
  ];

  const payBatch = db.batch();
  for (const p of payments) {
    payBatch.set(db.collection('payments').doc(p.id), p);
  }
  await payBatch.commit();
  console.log(`✅ ${payments.length} payments created`);

  // ============================================
  // 7. QITTAT
  // ============================================
  console.log('📝 Creating qittat...');
  const qittat = [
    {
      id: 'qit-1',
      name: 'قطة اجتماع العيد السنوي',
      reason: 'إيجار استراحة وضيافة اللقاء العائلي السنوي',
      description: 'تغطية تكاليف استئجار قاعة واستراحة اللقاء السنوي لذوي محسن شاملة الضيافة والعشاء والتجهيزات الصوتية.',
      created_at: FieldValue.serverTimestamp(),
      total_amount_halalas: 12000 * 100,
      distribution_mode: 'equal',
      status: 'قيد التحصيل',
      participants: [
        { member_id: 'mem-1', member_name: 'محمد محسن', share_amount_halalas: 1500 * 100, paid_amount_halalas: 1500 * 100, status: 'سدد كامل المبلغ' },
        { member_id: 'mem-2', member_name: 'أحمد عبدالله', share_amount_halalas: 1500 * 100, paid_amount_halalas: 1500 * 100, status: 'سدد كامل المبلغ' },
        { member_id: 'mem-5', member_name: 'فهد علي', share_amount_halalas: 1500 * 100, paid_amount_halalas: 1500 * 100, status: 'سدد كامل المبلغ' },
        { member_id: 'mem-6', member_name: 'عبدالرحمن صالح', share_amount_halalas: 1500 * 100, paid_amount_halalas: 1500 * 100, status: 'سدد كامل المبلغ' },
        { member_id: 'mem-8', member_name: 'تركي عبدالله', share_amount_halalas: 1500 * 100, paid_amount_halalas: 1000 * 100, status: 'دفع جزئياً' },
        { member_id: 'mem-11', member_name: 'سلمان صالح', share_amount_halalas: 1500 * 100, paid_amount_halalas: 1500 * 100, status: 'سدد كامل المبلغ' },
        { member_id: 'mem-13', member_name: 'بندر محسن', share_amount_halalas: 1500 * 100, paid_amount_halalas: 1000 * 100, status: 'دفع جزئياً' },
        { member_id: 'mem-3', member_name: 'خالد محمد', share_amount_halalas: 1500 * 100, paid_amount_halalas: 0, status: 'لم يدفع' },
      ],
    },
    {
      id: 'qit-2',
      name: 'قطة رحلة العلا العائلية',
      reason: 'رحلة شباب وأعضاء الأسرة الشتوية',
      description: 'تجهيز المخيم والمواصلات والوجبات لرحلة الأسرة الشتوية لمدة ثلاثة أيام.',
      created_at: FieldValue.serverTimestamp(),
      total_amount_halalas: 6000 * 100,
      distribution_mode: 'equal',
      status: 'قيد التحصيل',
      participants: [
        { member_id: 'mem-1', member_name: 'محمد محسن', share_amount_halalas: 1000 * 100, paid_amount_halalas: 1000 * 100, status: 'سدد كامل المبلغ' },
        { member_id: 'mem-4', member_name: 'عبدالله حسن', share_amount_halalas: 1000 * 100, paid_amount_halalas: 500 * 100, status: 'دفع جزئياً' },
        { member_id: 'mem-8', member_name: 'تركي عبدالله', share_amount_halalas: 1000 * 100, paid_amount_halalas: 1000 * 100, status: 'سدد كامل المبلغ' },
        { member_id: 'mem-10', member_name: 'سلطان فهد', share_amount_halalas: 1000 * 100, paid_amount_halalas: 1000 * 100, status: 'سدد كامل المبلغ' },
        { member_id: 'mem-14', member_name: 'مشعل تركي', share_amount_halalas: 1000 * 100, paid_amount_halalas: 0, status: 'لم يدفع' },
        { member_id: 'mem-16', member_name: 'يزيد خالد', share_amount_halalas: 1000 * 100, paid_amount_halalas: 500 * 100, status: 'دفع جزئياً' },
      ],
    },
    {
      id: 'qit-3',
      name: 'قطة استراحة نهاية الشهر',
      reason: 'استئجار استراحة عائلية وضيافة لخمسة مشاركين',
      description: 'قطة استراحة بقيمة 1,000 ريال موزعة بالتساوي على 5 أعضاء بواقع 200 ريال لكل مشارك.',
      created_at: FieldValue.serverTimestamp(),
      total_amount_halalas: 1000 * 100,
      distribution_mode: 'equal',
      status: 'قيد التحصيل',
      participants: [
        { member_id: 'mem-1', member_name: 'محمد محسن', share_amount_halalas: 200 * 100, paid_amount_halalas: 200 * 100, status: 'سدد كامل المبلغ' },
        { member_id: 'mem-2', member_name: 'أحمد عبدالله', share_amount_halalas: 200 * 100, paid_amount_halalas: 200 * 100, status: 'سدد كامل المبلغ' },
        { member_id: 'mem-4', member_name: 'عبدالله حسن', share_amount_halalas: 200 * 100, paid_amount_halalas: 100 * 100, status: 'دفع جزئياً' },
        { member_id: 'mem-7', member_name: 'ناصر أحمد', share_amount_halalas: 200 * 100, paid_amount_halalas: 0, status: 'لم يدفع' },
        { member_id: 'mem-8', member_name: 'تركي عبدالله', share_amount_halalas: 200 * 100, paid_amount_halalas: 200 * 100, status: 'سدد كامل المبلغ' },
      ],
    },
  ];

  const qittaBatch = db.batch();
  for (const q of qittat) {
    qittaBatch.set(db.collection('qittat').doc(q.id), q);
  }
  await qittaBatch.commit();
  console.log(`✅ ${qittat.length} qittat created`);

  // ============================================
  // 8. MARRIAGE AIDS
  // ============================================
  console.log('📝 Creating marriage_aids...');
  const marriageAids = [
    { id: 'mar-1', member_id: 'mem-8', member_name: 'تركي عبدالله', national_id: '1081726354', birth_date: '1993-09-11', amount_halalas: 5000 * 100, due_date: '2026-05-15', disbursement_date: '2026-05-20', status: 'تم الصرف', notes: 'تم تسليم المعونة بحضور رئيس المجموعة.', created_at: FieldValue.serverTimestamp() },
    { id: 'mar-2', member_id: 'mem-10', member_name: 'سلطان فهد', national_id: '1102938475', birth_date: '1998-06-25', amount_halalas: 5000 * 100, due_date: '2026-11-25', disbursement_date: '—', status: 'مستحقة', notes: 'تم اعتماد عقد النكاح وجاهزة للصرف في موعدها.', created_at: FieldValue.serverTimestamp() },
    { id: 'mar-3', member_id: 'mem-14', member_name: 'مشعل تركي', national_id: '1123948571', birth_date: '2001-07-04', amount_halalas: 5000 * 100, due_date: '2026-12-18', disbursement_date: '—', status: 'قيد الانتظار', notes: 'تم تقديم الطلب وبانتظار استكمال الأوراق.', created_at: FieldValue.serverTimestamp() },
    { id: 'mar-4', member_id: 'mem-15', member_name: 'ماجد حسن', national_id: '1067382910', birth_date: '1989-05-29', amount_halalas: 5000 * 100, due_date: '2026-03-10', disbursement_date: '2026-03-12', status: 'تم الصرف', notes: 'صرف معونة الزواج وفق لائحة عام 2026.', created_at: FieldValue.serverTimestamp() },
    { id: 'mar-5', member_id: 'mem-3', member_name: 'خالد محمد', national_id: '1089347120', birth_date: '1991-03-08', amount_halalas: 5000 * 100, due_date: '2026-01-15', disbursement_date: '2026-01-20', status: 'تم الصرف', notes: 'تم الصرف بالكامل.', created_at: FieldValue.serverTimestamp() },
  ];

  const marBatch = db.batch();
  for (const m of marriageAids) {
    marBatch.set(db.collection('marriage_aids').doc(m.id), m);
  }
  await marBatch.commit();
  console.log(`✅ ${marriageAids.length} marriage aids created`);

  // ============================================
  // 9. EXPENSES
  // ============================================
  console.log('📝 Creating expenses...');
  const expenses = [
    { id: 'exp-1', operation_number: 'EXP-2026-0041', year: 2026, title: 'ضيافة الاجتماع الدوري للأعضاء', reason: 'توفير القهوة والضيافة لاجتماع مجلس الصندوق الربع سنوي', category: 'ضيافة ومناسبات', amount_halalas: 850 * 100, balance_before_halalas: 0, balance_after_halalas: 0, date: '2026-11-09', recorded_by: 'محمد محسن', notes: 'فاتورة رقم 4412 مرفقة في ملف المصروفات.', created_at: FieldValue.serverTimestamp() },
    { id: 'exp-2', operation_number: 'EXP-2026-0040', year: 2026, title: 'دعم علاجي طارئ لأحد الأعضاء', reason: 'مساهمة طبية عاجلة معتمدة من إدارة الصندوق', category: 'مساعدات عاجلة', amount_halalas: 1500 * 100, balance_before_halalas: 0, balance_after_halalas: 0, date: '2026-11-02', recorded_by: 'محمد محسن', notes: 'موافقة لجنة الصندوق بتاريخ 2026-11-01.', created_at: FieldValue.serverTimestamp() },
    { id: 'exp-3', operation_number: 'EXP-2026-0039', year: 2026, title: 'رسوم طباعة كتيب الصندوق والسجلات', reason: 'تجهيز السجلات والملفات السنوية لرؤساء المجموعات', category: 'تشغيل وإدارة', amount_halalas: 420 * 100, balance_before_halalas: 0, balance_after_halalas: 0, date: '2026-10-20', recorded_by: 'أحمد عبدالله', notes: 'مطبعة الإتقان.', created_at: FieldValue.serverTimestamp() },
    { id: 'exp-4', operation_number: 'EXP-2026-0038', year: 2026, title: 'صيانة أجهزة التكييف في المجلس العائلي', reason: 'صيانة دورية قبل موسم الشتاء', category: 'صيانة ومرافق', amount_halalas: 680 * 100, balance_before_halalas: 0, balance_after_halalas: 0, date: '2026-10-11', recorded_by: 'فهد علي', notes: 'تم الفحص والتشغيل.', created_at: FieldValue.serverTimestamp() },
    { id: 'exp-5', operation_number: 'EXP-2026-0037', year: 2026, title: 'مساهمة دعم أسري موسمي', reason: 'توفير احتياجات دراسية ومستلزمات للأسر المستحقة', category: 'دعم أسري', amount_halalas: 800 * 100, balance_before_halalas: 0, balance_after_halalas: 0, date: '2026-09-25', recorded_by: 'محمد محسن', notes: 'ضمن بند التكافل الأسري.', created_at: FieldValue.serverTimestamp() },
  ];

  const expBatch = db.batch();
  for (const e of expenses) {
    expBatch.set(db.collection('expenses').doc(e.id), e);
  }
  await expBatch.commit();
  console.log(`✅ ${expenses.length} expenses created`);

  // ============================================
  // 10. FUND SETTINGS
  // ============================================
  console.log('📝 Creating fund_settings...');
  const fundSettings = {
    fund_name: 'صندوق الإشراف',
    sub_name: 'ذوي محسن',
    currency: 'ر.س',
    city: 'الرياض',
    notify_on_payment: true,
    notify_on_overdue: true,
    notify_on_marriage_aid: true,
    monthly_reminder_day: 25,
    compact_tables: false,
  };
  
  await db.collection('fund_settings').doc('main').set(fundSettings);
  console.log(`✅ fund_settings created`);

// ============================================
  // 11. MEMBER DIRECTORY (for search)
  // ============================================
  console.log('📝 Creating member_directory...');
  const dirBatch = db.batch();
  for (const m of members) {
    const groupId = m.group_id ?? '';
    console.log(`Member ${m.id} (${m.name}) groupId:`, groupId);
    dirBatch.set(db.collection('member_directory').doc(m.id), {
      id: m.id,
      name: m.name,
      groupId: groupId,
      groupName: m.group_name,
      memberStatus: m.member_status,
    });
  }
  await dirBatch.commit();
  console.log(`✅ ${members.length} member directory entries created`);

  console.log('\n🎉 =============================================');
  console.log('✅ FIRESTORE POPULATION COMPLETE!');
  console.log('🎉 =============================================');
  console.log('\n📋 Summary:');
  console.log(`   system_users: ${users.length}`);
  console.log(`   groups: ${groups.length}`);
  console.log(`   members: ${members.length}`);
  console.log(`   year_configs: ${yearConfigs.length}`);
  console.log(`   member_subscriptions: ${subscriptions.length}`);
  console.log(`   payments: ${payments.length}`);
  console.log(`   qittat: ${qittat.length}`);
  console.log(`   marriage_aids: ${marriageAids.length}`);
  console.log(`   expenses: ${expenses.length}`);
  console.log(`   fund_settings: 1`);
  console.log(`   member_directory: ${members.length}`);
  console.log('\n🔑 Login credentials for all users:');
  console.log('   Username: m.mohsen / a.abdullah / f.ali / t.abdullah / ab.saleh');
  console.log('   Password: password123');
  console.log('\n🧪 Test with: npx playwright test --project="iPhone 14 (WebKit)" --reporter=line');
}

main().catch(console.error);