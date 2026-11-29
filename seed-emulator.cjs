const { initializeApp, applicationDefault, cert } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const crypto = require('crypto');

// Initialize Admin SDK to use emulator
process.env.FIRESTORE_EMULATOR_HOST = 'localhost:8080';
process.env.GCLOUD_PROJECT = 'supervision-fund';

const app = initializeApp({ projectId: 'supervision-fund' });
const db = getFirestore(app);

// Password hashing utilities (matching frontend's initializeUserPasswords)
function hashPassword(password) {
  const salt = 'supervision-fund-salt-2024';
  return crypto.createHash('sha256').update(password + salt).digest('hex');
}

async function seedSystemUsers() {
  console.log('Seeding system_users...');
  const users = [
    {
      id: 'usr-1',
      name: 'محمد محسن',
      username: 'm.mohsen',
      role: 'مدير الصندوق',
      groupName: 'جميع المجموعات',
      permissions: [
        'dashboard', 'members', 'groups', 'subscriptions', 'payments',
        'overdue', 'qittat', 'marriage-aid', 'expenses', 'reports',
        'users', 'settings'
      ],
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
      permissions: ['dashboard', 'members', 'groups', 'subscriptions', 'overdue'],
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
      permissions: ['dashboard', 'members', 'groups', 'subscriptions', 'overdue'],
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
      permissions: ['dashboard', 'members', 'groups', 'subscriptions', 'overdue'],
      status: 'نشط',
      createdAt: '2023-01-15',
    },
  ];

  const batch = db.batch();
  for (const user of users) {
    const ref = db.collection('system_users').doc(user.id);
    batch.set(ref, {
      ...user,
      password_hash: hashPassword('password123'),
      password_salt: 'supervision-fund-salt-2024',
      updated_at: new Date(),
    });
  }
  await batch.commit();
  console.log(`Seeded ${users.length} system_users`);
}

async function seedGroups() {
  console.log('Seeding groups...');
  const groups = [
    { id: 'grp-1', name: 'مجموعة أبناء محسن الأول', leaderId: 'mem-1', leaderUserId: 'usr-1', leaderName: 'محمد محسن', description: 'المجموعة الرئيسية لأبناء الفرع الأول ومتابعة اشتراكاتهم الشهرية.', createdAt: '2022-01-10' },
    { id: 'grp-2', name: 'مجموعة ذوي عبدالله', leaderId: 'mem-2', leaderUserId: 'usr-2', leaderName: 'أحمد Abdullah', description: 'تضم أبناء وأحفاد عبدالله وتنسق مساهماتهم السنوية والقطات.', createdAt: '2022-02-15' },
    { id: 'grp-3', name: 'مجموعة ذوي علي', leaderId: 'mem-5', leaderUserId: 'usr-3', leaderName: 'فهد علي', description: 'مجموعة فرع علي بن محسن لمتابعة السداد ومعونات الزواج.', createdAt: '2022-04-03' },
    { id: 'grp-4', name: 'مجموعة ذوي صالح', leaderId: 'mem-6', leaderUserId: 'usr-5', leaderName: 'عبدالرحمن صالح', description: 'تشمل أعضاء أسرة صالح وحفدته ضمن صندوق الإشراف.', createdAt: '2023-01-12' },
    { id: 'grp-5', name: 'مجموعة الشباب والناشئة', leaderId: 'mem-8', leaderName: 'تركي Abdullah', description: 'مجموعة الأعضاء الجدد والشباب المنضمين حديثاً للصندوق.', createdAt: '2024-03-01' },
  ];

  const batch = db.batch();
  for (const group of groups) {
    const ref = db.collection('groups').doc(group.id);
    batch.set(ref, group);
  }
  await batch.commit();
  console.log(`Seeded ${groups.length} groups`);
}

async function seedMembers() {
  console.log('Seeding members...');
  const members = [
    { id: 'mem-1', serial: 1, name: 'محمد محسن', nationalId: '1045829104', birthDate: '1978-05-14', groupId: 'grp-1', groupName: 'مجموعة أبناء محسن الأول', joinDate: '2022-01-10', memberStatus: 'نشط', subscriptionStatus: 'مسدد' },
    { id: 'mem-2', serial: 2, name: 'أحمد Abdullah', nationalId: '1062918473', birthDate: '1982-11-22', groupId: 'grp-2', groupName: 'مجموعة ذوي عبدالله', joinDate: '2022-02-15', memberStatus: 'نشط', subscriptionStatus: 'مسدد' },
    { id: 'mem-3', serial: 3, name: 'خالد محمد', nationalId: '1089347120', birthDate: '1991-03-08', groupId: 'grp-1', groupName: 'مجموعة أبناء محسن الأول', joinDate: '2022-03-01', memberStatus: 'نشط', subscriptionStatus: 'متأخر' },
    { id: 'mem-4', serial: 4, name: 'عبدالله حسن', nationalId: '1053928174', birthDate: '1986-08-19', groupId: 'grp-2', groupName: 'مجموعة ذوي عبدالله', joinDate: '2022-04-12', memberStatus: 'نشط', subscriptionStatus: 'مسدد جزئياً' },
    { id: 'mem-5', serial: 5, name: 'فهد علي', nationalId: '1038471925', birthDate: '1975-12-03', groupId: 'grp-3', groupName: 'مجموعة ذوي علي', joinDate: '2022-04-03', memberStatus: 'نشط', subscriptionStatus: 'مسدد' },
    { id: 'mem-6', serial: 6, name: 'عبدالرحمن صالح', nationalId: '1074920183', birthDate: '1980-07-27', groupId: 'grp-4', groupName: 'مجموعة ذوي صالح', joinDate: '2023-01-12', memberStatus: 'نشط', subscriptionStatus: 'مسدد' },
    { id: 'mem-7', serial: 7, name: 'ناصر أحمد', nationalId: '1094827163', birthDate: '1995-01-30', groupId: 'grp-2', groupName: 'مجموعة ذوي عبدالله', joinDate: '2023-05-18', memberStatus: 'نشط', subscriptionStatus: 'متأخر' },
    { id: 'mem-8', serial: 8, name: 'تركي Abdullah', nationalId: '1081726354', birthDate: '1993-09-11', groupId: 'grp-5', groupName: 'مجموعة الشباب والناشئة', joinDate: '2024-03-01', memberStatus: 'نشط', subscriptionStatus: 'مسدد' },
    { id: 'mem-9', serial: 9, name: 'سعد عبدالعزيز', nationalId: '1068273645', birthDate: '1988-04-16', groupId: 'grp-3', groupName: 'مجموعة ذوي علي', joinDate: '2023-08-22', memberStatus: 'نشط', subscriptionStatus: 'متأخر' },
    { id: 'mem-10', serial: 10, name: 'سلطان فهد', nationalId: '1102938475', birthDate: '1998-06-25', groupId: 'grp-3', groupName: 'مجموعة ذوي علي', joinDate: '2024-01-15', memberStatus: 'نشط', subscriptionStatus: 'مسدد جزئياً' },
    { id: 'mem-11', serial: 11, name: 'سلمان صالح', nationalId: '1078291034', birthDate: '1984-10-09', groupId: 'grp-4', groupName: 'مجموعة ذوي صالح', joinDate: '2023-02-19', memberStatus: 'نشط', subscriptionStatus: 'مسدد' },
    { id: 'mem-12', serial: 12, name: 'فيصل عبدالرحمن', nationalId: '1112839405', birthDate: '2000-02-14', groupId: 'grp-4', groupName: 'مجموعة ذوي صالح', joinDate: '2024-06-05', memberStatus: 'نشط', subscriptionStatus: 'متأخر' },
    { id: 'mem-13', serial: 13, name: 'بندر محسن', nationalId: '1058291046', birthDate: '1987-12-20', groupId: 'grp-1', groupName: 'مجموعة أبناء محسن الأول', joinDate: '2022-06-14', memberStatus: 'نشط', subscriptionStatus: 'مسدد' },
    { id: 'mem-14', serial: 14, name: 'مشعل تركي', nationalId: '1123948571', birthDate: '2001-07-04', groupId: 'grp-5', groupName: 'مجموعة الشباب والناشئة', joinDate: '2025-01-11', memberStatus: 'نشط', subscriptionStatus: 'مسدد جزئياً' },
    { id: 'mem-15', serial: 15, name: 'ماجد حسن', nationalId: '1067382910', birthDate: '1989-05-29', groupId: 'grp-2', groupName: 'مجموعة ذوي عبدالله', joinDate: '2023-11-03', memberStatus: 'نشط', subscriptionStatus: 'مسدد' },
    { id: 'mem-16', serial: 16, name: 'يزيد خالد', nationalId: '1130294856', birthDate: '2002-09-17', groupId: 'grp-5', groupName: 'مجموعة الشباب والناشئة', joinDate: '2026-09-02', memberStatus: 'نشط', subscriptionStatus: 'مسدد' },
  ];

  const batch = db.batch();
  for (const member of members) {
    const ref = db.collection('members').doc(member.id);
    batch.set(ref, member);
  }
  await batch.commit();
  console.log(`Seeded ${members.length} members`);
}

async function seedMemberDirectory() {
  console.log('Seeding member_directory...');
  const members = [
    { id: 'mem-1', name: 'محمد محسن', groupId: 'grp-1', groupName: 'مجموعة أبناء محسن الأول', memberStatus: 'نشط' },
    { id: 'mem-2', name: 'أحمد Abdullah', groupId: 'grp-2', groupName: 'مجموعة ذوي عبدالله', memberStatus: 'نشط' },
    { id: 'mem-3', name: 'خالد محمد', groupId: 'grp-1', groupName: 'مجموعة أبناء محسن الأول', memberStatus: 'نشط' },
    { id: 'mem-4', name: 'عبدالله حسن', groupId: 'grp-2', groupName: 'مجموعة ذوي عبدالله', memberStatus: 'نشط' },
    { id: 'mem-5', name: 'فهد علي', groupId: 'grp-3', groupName: 'مجموعة ذوي علي', memberStatus: 'نشط' },
    { id: 'mem-6', name: 'عبدالرحمن صالح', groupId: 'grp-4', groupName: 'مجموعة ذوي صالح', memberStatus: 'نشط' },
    { id: 'mem-7', name: 'ناصر أحمد', groupId: 'grp-2', groupName: 'مجموعة ذوي عبدالله', memberStatus: 'نشط' },
    { id: 'mem-8', name: 'تركي Abdullah', groupId: 'grp-5', groupName: 'مجموعة الشباب والناشئة', memberStatus: 'نشط' },
    { id: 'mem-9', name: 'سعد عبدالعزيز', groupId: 'grp-3', groupName: 'مجموعة ذوي علي', memberStatus: 'نشط' },
    { id: 'mem-10', name: 'سلطان فهد', groupId: 'grp-3', groupName: 'مجموعة ذوي علي', memberStatus: 'نشط' },
    { id: 'mem-11', name: 'سلمان صالح', groupId: 'grp-4', groupName: 'مجموعة ذوي صالح', memberStatus: 'نشط' },
    { id: 'mem-12', name: 'فيصل عبدالرحمن', groupId: 'grp-4', groupName: 'مجموعة ذوي صالح', memberStatus: 'نشط' },
    { id: 'mem-13', name: 'بندر محسن', groupId: 'grp-1', groupName: 'مجموعة أبناء محسن الأول', memberStatus: 'نشط' },
    { id: 'mem-14', name: 'مشعل تركي', groupId: 'grp-5', groupName: 'مجموعة الشباب والناشئة', memberStatus: 'نشط' },
    { id: 'mem-15', name: 'ماجد حسن', groupId: 'grp-2', groupName: 'مجموعة ذوي عبدالله', memberStatus: 'نشط' },
    { id: 'mem-16', name: 'يزيد خالد', groupId: 'grp-5', groupName: 'مجموعة الشباب والناشئة', memberStatus: 'نشط' },
  ];

  const batch = db.batch();
  for (const member of members) {
    const ref = db.collection('member_directory').doc(member.id);
    batch.set(ref, member);
  }
  await batch.commit();
  console.log(`Seeded ${members.length} member_directory entries`);
}

async function seedYearConfigs() {
  console.log('Seeding year_configs...');
  const configs = [
    { year: 1447, foundingFee: 100, monthlyFee: 20, monthsCount: 12 },
    ...Array.from({ length: 10 }, (_, idx) => ({
      year: 2026 + idx,
      foundingFee: 200,
      monthlyFee: 50,
      monthsCount: 12,
    })),
  ];

  const batch = db.batch();
  for (const config of configs) {
    const ref = db.collection('year_configs').doc(String(config.year));
    batch.set(ref, config);
  }
  await batch.commit();
  console.log(`Seeded ${configs.length} year_configs`);
}

function toHalalas(sar) {
  const n = Number(sar);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100);
}

function fromHalalas(halalas) {
  if (!Number.isFinite(halalas)) return 0;
  return Math.round(halalas) / 100;
}

async function seedSubscriptions() {
  console.log('Seeding subscriptions (member_subscriptions)...');
  
  const paidAll12 = Array(12).fill('paid');
  const paidAll12Amounts2026 = Array(12).fill(50);

  const partialPatternA = [
    'paid', 'paid', 'paid', 'paid', 'paid', 'paid', 'paid', 'partial', 'overdue', 'overdue', 'overdue', 'overdue'
  ];
  const partialPatternAAmounts2026 = [50, 50, 50, 50, 50, 50, 50, 25, 0, 0, 0, 0];

  const overduePatternA = [
    'paid', 'paid', 'paid', 'paid', 'paid', 'overdue', 'overdue', 'overdue', 'overdue', 'overdue', 'overdue', 'overdue'
  ];
  const overduePatternAAmounts2026 = [50, 50, 50, 50, 50, 0, 0, 0, 0, 0, 0, 0];

  const overduePatternB = [
    'paid', 'paid', 'paid', 'overdue', 'overdue', 'overdue', 'overdue', 'overdue', 'overdue', 'overdue', 'overdue', 'overdue'
  ];
  const overduePatternBAmounts2026 = [50, 50, 50, 0, 0, 0, 0, 0, 0, 0, 0, 0];

  const testMembers = [
    { id: 'mem-1', status: 'مسدد' },
    { id: 'mem-2', status: 'مسدد' },
    { id: 'mem-3', status: 'متأخر' },
    { id: 'mem-4', status: 'مسدد جزئياً' },
    { id: 'mem-5', status: 'مسدد' },
    { id: 'mem-6', status: 'مسدد' },
    { id: 'mem-7', status: 'متأخر' },
    { id: 'mem-8', status: 'مسدد' },
    { id: 'mem-9', status: 'متأخر' },
    { id: 'mem-10', status: 'مسدد جزئياً' },
    { id: 'mem-11', status: 'مسدد' },
    { id: 'mem-12', status: 'متأخر' },
    { id: 'mem-13', status: 'مسدد' },
    { id: 'mem-14', status: 'مسدد جزئياً' },
    { id: 'mem-15', status: 'مسدد' },
    { id: 'mem-16', status: 'مسدد' },
  ];

  const subscriptions = [];
  
  // 2026 subscriptions
  for (const m of testMembers) {
    if (m.status === 'مسدد') {
      subscriptions.push({
        memberId: m.id,
        year: 2026,
        foundingStatus: 'paid',
        foundingPaidAmount: 200,
        months: [...paidAll12],
        monthPaidAmounts: [...paidAll12Amounts2026],
      });
    } else if (m.status === 'مسدد جزئياً') {
      subscriptions.push({
        memberId: m.id,
        year: 2026,
        foundingStatus: 'paid',
        foundingPaidAmount: 200,
        months: [...partialPatternA],
        monthPaidAmounts: [...partialPatternAAmounts2026],
      });
    } else {
      const isPatternA = m.id === 'mem-3' || m.id === 'mem-9';
      subscriptions.push({
        memberId: m.id,
        year: 2026,
        foundingStatus: isPatternA ? 'paid' : 'overdue',
        foundingPaidAmount: isPatternA ? 200 : 0,
        months: isPatternA ? [...overduePatternA] : [...overduePatternB],
        monthPaidAmounts: isPatternA ? [...overduePatternAAmounts2026] : [...overduePatternBAmounts2026],
      });
    }
  }

  // 2027-2035 subscriptions (future years - all upcoming)
  for (let year = 2027; year <= 2035; year++) {
    for (const m of testMembers) {
      subscriptions.push({
        memberId: m.id,
        year: year,
        foundingStatus: 'overdue',
        foundingPaidAmount: 0,
        months: Array(12).fill('upcoming'),
        monthPaidAmounts: Array(12).fill(0),
      });
    }
  }

  const batch = db.batch();
  for (const sub of subscriptions) {
    const ref = db.collection('member_subscriptions').doc(`${sub.memberId}_${sub.year}`);
    batch.set(ref, sub);
  }
  await batch.commit();
  console.log(`Seeded ${subscriptions.length} subscriptions`);
}

async function seedPayments() {
  console.log('Seeding payments...');
  const payments = [
    { id: 'pay-1', memberId: 'mem-1', memberName: 'محمد محسن', nationalId: '1045829104', groupId: 'grp-1', groupName: 'مجموعة أبناء محسن الأول', year: 2026, monthsLabel: 'رسوم التأسيس + يناير - ديسمبر', allocatedToFounding: 200, allocatedMonthIndices: [0,1,2,3,4,5,6,7,8,9,10,11], dueAmount: 800, amount: 800, remainingAmount: 0, paymentMethod: 'تحويل بنكي', date: '2026-11-12', status: 'مكتمل', notes: 'سداد اشتراك السنة المالية 2026 بالكامل عبر التحويل البنكي.', idempotencyKey: 'idem-pay-1' },
    { id: 'pay-2', memberId: 'mem-2', memberName: 'أحمد Abdullah', nationalId: '1062918473', groupId: 'grp-2', groupName: 'مجموعة ذوي عبدالله', year: 2026, monthsLabel: 'رسوم التأسيس + يناير - ديسمبر', allocatedToFounding: 200, allocatedMonthIndices: [0,1,2,3,4,5,6,7,8,9,10,11], dueAmount: 800, amount: 800, remainingAmount: 0, paymentMethod: 'تحويل بنكي', date: '2026-11-10', status: 'مكتمل', notes: 'سداد سنوي كامل.', idempotencyKey: 'idem-pay-2' },
    { id: 'pay-3', memberId: 'mem-5', memberName: 'فهد علي', nationalId: '1038471925', groupId: 'grp-3', groupName: 'مجموعة ذوي علي', year: 2026, monthsLabel: 'رسوم التأسيس + يناير - ديسمبر', allocatedToFounding: 200, allocatedMonthIndices: [0,1,2,3,4,5,6,7,8,9,10,11], dueAmount: 800, amount: 800, remainingAmount: 0, paymentMethod: 'نقدي', date: '2026-11-08', status: 'مكتمل', notes: 'سداد كامل لمستحقات سنة 2026.', idempotencyKey: 'idem-pay-3' },
    { id: 'pay-4', memberId: 'mem-6', memberName: 'عبدالرحمن صالح', nationalId: '1074920183', groupId: 'grp-4', groupName: 'مجموعة ذوي صالح', year: 2026, monthsLabel: 'رسوم التأسيس + يناير - ديسمبر', allocatedToFounding: 200, allocatedMonthIndices: [0,1,2,3,4,5,6,7,8,9,10,11], dueAmount: 800, amount: 800, remainingAmount: 0, paymentMethod: 'نقدي', date: '2026-11-05', status: 'مكتمل', notes: 'تم استلام المبلغ عن طريق رئيس المجموعة.', idempotencyKey: 'idem-pay-4' },
    { id: 'pay-5', memberId: 'mem-4', memberName: 'عبدالله حسن', nationalId: '1053928174', groupId: 'grp-2', groupName: 'مجموعة ذوي عبدالله', year: 2026, monthsLabel: 'رسوم التأسيس + يناير - أغسطس (دفعة جزئية)', allocatedToFounding: 200, allocatedMonthIndices: [0,1,2,3,4,5,6,7], dueAmount: 800, amount: 575, remainingAmount: 225, paymentMethod: 'تحويل بنكي', date: '2026-11-02', status: 'مدفوع جزئياً', notes: 'سداد رسوم التأسيس و7 أشهر ونصف شهر أغسطس.', idempotencyKey: 'idem-pay-5' },
    { id: 'pay-6', memberId: 'mem-8', memberName: 'تركي Abdullah', nationalId: '1081726354', groupId: 'grp-5', groupName: 'مجموعة الشباب والناشئة', year: 2026, monthsLabel: 'رسوم التأسيس + يناير - ديسمبر', allocatedToFounding: 200, allocatedMonthIndices: [0,1,2,3,4,5,6,7,8,9,10,11], dueAmount: 800, amount: 800, remainingAmount: 0, paymentMethod: 'تحويل بنكي', date: '2026-10-28', status: 'مكتمل', notes: 'سداد سنوي كامل.', idempotencyKey: 'idem-pay-6' },
    { id: 'pay-7', memberId: 'mem-10', memberName: 'سلطان فهد', nationalId: '1102938475', groupId: 'grp-3', groupName: 'مجموعة ذوي علي', year: 2026, monthsLabel: 'رسوم التأسيس + يناير - أغسطس (دفعة جزئية)', allocatedToFounding: 200, allocatedMonthIndices: [0,1,2,3,4,5,6,7], dueAmount: 800, amount: 575, remainingAmount: 225, paymentMethod: 'تحويل بنكي', date: '2026-10-25', status: 'مدفوع جزئياً', notes: 'دفعة جزئية على أن يُستكمل الباقي لاحقاً.', idempotencyKey: 'idem-pay-7' },
    { id: 'pay-8', memberId: 'mem-11', memberName: 'سلمان صالح', nationalId: '1078291034', groupId: 'grp-4', groupName: 'مجموعة ذوي صالح', year: 2026, monthsLabel: 'رسوم التأسيس + يناير - ديسمبر', allocatedToFounding: 200, allocatedMonthIndices: [0,1,2,3,4,5,6,7,8,9,10,11], dueAmount: 800, amount: 800, remainingAmount: 0, paymentMethod: 'تحويل بنكي', date: '2026-10-24', status: 'مكتمل', notes: 'حوالة بنكية رقم 88421.', idempotencyKey: 'idem-pay-8' },
    { id: 'pay-9', memberId: 'mem-13', memberName: 'بندر محسن', nationalId: '1058291046', groupId: 'grp-1', groupName: 'مجموعة أبناء محسن الأول', year: 2026, monthsLabel: 'رسوم التأسيس + يناير - ديسمبر', allocatedToFounding: 200, allocatedMonthIndices: [0,1,2,3,4,5,6,7,8,9,10,11], dueAmount: 800, amount: 800, remainingAmount: 0, paymentMethod: 'تحويل بنكي', date: '2026-09-18', status: 'مكتمل', notes: 'سداد سنوي كامل.', idempotencyKey: 'idem-pay-9' },
    { id: 'pay-10', memberId: 'mem-14', memberName: 'مشعل تركي', nationalId: '1123948571', groupId: 'grp-5', groupName: 'مجموعة الشباب والناشئة', year: 2026, monthsLabel: 'رسوم التأسيس + يناير - أغسطس (دفعة جزئية)', allocatedToFounding: 200, allocatedMonthIndices: [0,1,2,3,4,5,6,7], dueAmount: 800, amount: 575, remainingAmount: 225, paymentMethod: 'تحويل بنكي', date: '2026-09-10', status: 'مدفوع جزئياً', notes: 'سداد جزئي.', idempotencyKey: 'idem-pay-10' },
    { id: 'pay-11', memberId: 'mem-15', memberName: 'ماجد حسن', nationalId: '1067382910', groupId: 'grp-2', groupName: 'مجموعة ذوي عبدالله', year: 2026, monthsLabel: 'رسوم التأسيس + يناير - ديسمبر', allocatedToFounding: 200, allocatedMonthIndices: [0,1,2,3,4,5,6,7,8,9,10,11], dueAmount: 800, amount: 800, remainingAmount: 0, paymentMethod: 'تحويل بنكي', date: '2026-08-14', status: 'مكتمل', notes: 'سداد سنوي كامل.', idempotencyKey: 'idem-pay-11' },
    { id: 'pay-12', memberId: 'mem-16', memberName: 'يزيد خالد', nationalId: '1130294856', groupId: 'grp-5', groupName: 'مجموعة الشباب والناشئة', year: 2026, monthsLabel: 'رسوم التأسيس + يناير - ديسمبر', allocatedToFounding: 200, allocatedMonthIndices: [0,1,2,3,4,5,6,7,8,9,10,11], dueAmount: 800, amount: 800, remainingAmount: 0, paymentMethod: 'تحويل بنكي', date: '2026-09-05', status: 'مكتمل', notes: 'سداد كامل عند الانضمام.', idempotencyKey: 'idem-pay-12' },
    { id: 'pay-13', memberId: 'mem-3', memberName: 'خالد محمد', nationalId: '1089347120', groupId: 'grp-1', groupName: 'مجموعة أبناء محسن الأول', year: 2026, monthsLabel: 'رسوم التأسيس + يناير - مايو (دفعة جزئية)', allocatedToFounding: 200, allocatedMonthIndices: [0,1,2,3,4], dueAmount: 800, amount: 450, remainingAmount: 350, paymentMethod: 'نقدي', date: '2026-05-20', status: 'مدفوع جزئياً', notes: 'سداد رسوم التأسيس و5 أشهر.', idempotencyKey: 'idem-pay-13' },
    { id: 'pay-14', memberId: 'mem-9', memberName: 'سعد عبدالعزيز', nationalId: '1068273645', groupId: 'grp-3', groupName: 'مجموعة ذوي علي', year: 2026, monthsLabel: 'رسوم التأسيس + يناير - مايو (دفعة جزئية)', allocatedToFounding: 200, allocatedMonthIndices: [0,1,2,3,4], dueAmount: 800, amount: 450, remainingAmount: 350, paymentMethod: 'تحويل بنكي', date: '2026-05-11', status: 'مدفوع جزئياً', notes: 'سداد رسوم التأسيس و5 أشهر.', idempotencyKey: 'idem-pay-14' },
    { id: 'pay-15', memberId: 'mem-7', memberName: 'ناصر أحمد', nationalId: '1094827163', groupId: 'grp-2', groupName: 'مجموعة ذوي عبدالله', year: 2026, monthsLabel: 'يناير - مارس (دفعة جزئية)', allocatedToFounding: 0, allocatedMonthIndices: [0,1,2], dueAmount: 800, amount: 150, remainingAmount: 650, paymentMethod: 'نقدي', date: '2026-03-19', status: 'مدفوع جزئياً', notes: 'سداد 3 أشهر الأولى فقط.', idempotencyKey: 'idem-pay-15' },
    { id: 'pay-16', memberId: 'mem-12', memberName: 'فيصل عبدالرحمن', nationalId: '1112839405', groupId: 'grp-4', groupName: 'مجموعة ذوي صالح', year: 2026, monthsLabel: 'يناير - مارس (دفعة جزئية)', allocatedToFounding: 0, allocatedMonthIndices: [0,1,2], dueAmount: 800, amount: 150, remainingAmount: 650, paymentMethod: 'نقدي', date: '2026-03-15', status: 'مدفوع جزئياً', notes: 'سداد 3 أشهر الأولى فقط.', idempotencyKey: 'idem-pay-16' },
  ];

  const batch = db.batch();
  for (const payment of payments) {
    const ref = db.collection('payments').doc(payment.id);
    batch.set(ref, payment);
  }
  await batch.commit();
  console.log(`Seeded ${payments.length} payments`);
}

async function seedCashTransactions() {
  console.log('Seeding cash_transactions...');
  
  const transactions = [
    // Payments as income
    ...[
      { id: 'pay-1', memberId: 'mem-1', memberName: 'محمد محسن', groupId: 'grp-1', groupName: 'مجموعة أبناء محسن الأول', amount: 800, date: '2026-11-12', year: 2026 },
      { id: 'pay-2', memberId: 'mem-2', memberName: 'أحمد Abdullah', groupId: 'grp-2', groupName: 'مجموعة ذوي عبدالله', amount: 800, date: '2026-11-10', year: 2026 },
      { id: 'pay-3', memberId: 'mem-5', memberName: 'فهد علي', groupId: 'grp-3', groupName: 'مجموعة ذوي علي', amount: 800, date: '2026-11-08', year: 2026 },
      { id: 'pay-4', memberId: 'mem-6', memberName: 'عبدالرحمن صالح', groupId: 'grp-4', groupName: 'مجموعة ذوي صالح', amount: 800, date: '2026-11-05', year: 2026 },
      { id: 'pay-5', memberId: 'mem-4', memberName: 'عبدالله حسن', groupId: 'grp-2', groupName: 'مجموعة ذوي عبدالله', amount: 575, date: '2026-11-02', year: 2026 },
      { id: 'pay-6', memberId: 'mem-8', memberName: 'تركي Abdullah', groupId: 'grp-5', groupName: 'مجموعة الشباب والناشئة', amount: 800, date: '2026-10-28', year: 2026 },
      { id: 'pay-7', memberId: 'mem-10', memberName: 'سلطان فهد', groupId: 'grp-3', groupName: 'مجموعة ذوي علي', amount: 575, date: '2026-10-25', year: 2026 },
      { id: 'pay-8', memberId: 'mem-11', memberName: 'سلمان صالح', groupId: 'grp-4', groupName: 'مجموعة ذوي صالح', amount: 800, date: '2026-10-24', year: 2026 },
      { id: 'pay-9', memberId: 'mem-13', memberName: 'بندر محسن', groupId: 'grp-1', groupName: 'مجموعة أبناء محسن الأول', amount: 800, date: '2026-09-18', year: 2026 },
      { id: 'pay-10', memberId: 'mem-14', memberName: 'مشعل تركي', groupId: 'grp-5', groupName: 'مجموعة الشباب والناشئة', amount: 575, date: '2026-09-10', year: 2026 },
      { id: 'pay-11', memberId: 'mem-15', memberName: 'ماجد حسن', groupId: 'grp-2', groupName: 'مجموعة ذوي عبدالله', amount: 800, date: '2026-08-14', year: 2026 },
      { id: 'pay-12', memberId: 'mem-16', memberName: 'يزيد خالد', groupId: 'grp-5', groupName: 'مجموعة الشباب والناشئة', amount: 800, date: '2026-09-05', year: 2026 },
      { id: 'pay-13', memberId: 'mem-3', memberName: 'خالد محمد', groupId: 'grp-1', groupName: 'مجموعة أبناء محسن الأول', amount: 450, date: '2026-05-20', year: 2026 },
      { id: 'pay-14', memberId: 'mem-9', memberName: 'سعد عبدالعزيز', groupId: 'grp-3', groupName: 'مجموعة ذوي علي', amount: 450, date: '2026-05-11', year: 2026 },
      { id: 'pay-15', memberId: 'mem-7', memberName: 'ناصر أحمد', groupId: 'grp-2', groupName: 'مجموعة ذوي عبدالله', amount: 150, date: '2026-03-19', year: 2026 },
      { id: 'pay-16', memberId: 'mem-12', memberName: 'فيصل عبدالرحمن', groupId: 'grp-4', groupName: 'مجموعة ذوي صالح', amount: 150, date: '2026-03-15', year: 2026 },
    ].map(p => ({
      id: `tx-${p.id}`,
      direction: 'income',
      category: 'subscription',
      amount: p.amount,
      amountHalalas: p.amount * 100,
      date: p.date,
      year: p.year,
      memberId: p.memberId,
      memberName: p.memberName,
      groupId: p.groupId,
      groupName: p.groupName,
      sourceType: 'subscription',
      sourceId: p.id,
      description: `سداد اشتراك - ${p.memberName}`,
      idempotencyKey: `idem-${p.id}`,
      createdAt: new Date(),
    })),
    // Marriage aids
    { id: 'tx-mar-1', direction: 'expense', category: 'marriage_aid', amount: 5000, amountHalalas: 500000, date: '2026-05-20', year: 2026, memberId: 'mem-8', memberName: 'تركي Abdullah', groupId: 'grp-5', groupName: 'مجموعة الشباب والناشئة', sourceType: 'marriage_aid', sourceId: 'mar-1', description: 'معونة زواج - تركي Abdullah', idempotencyKey: 'idem-mar-1', createdAt: new Date() },
    { id: 'tx-mar-4', direction: 'expense', category: 'marriage_aid', amount: 5000, amountHalalas: 500000, date: '2026-03-12', year: 2026, memberId: 'mem-15', memberName: 'ماجد حسن', groupId: 'grp-2', groupName: 'مجموعة ذوي عبدالله', sourceType: 'marriage_aid', sourceId: 'mar-4', description: 'معونة زواج - ماجد حسن', idempotencyKey: 'idem-mar-4', createdAt: new Date() },
    { id: 'tx-mar-5', direction: 'expense', category: 'marriage_aid', amount: 5000, amountHalalas: 500000, date: '2026-01-20', year: 2026, memberId: 'mem-3', memberName: 'خالد محمد', groupId: 'grp-1', groupName: 'مجموعة أبناء محسن الأول', sourceType: 'marriage_aid', sourceId: 'mar-5', description: 'معونة زواج - خالد محمد', idempotencyKey: 'idem-mar-5', createdAt: new Date() },
    // Expenses
    { id: 'tx-exp-1', direction: 'expense', category: 'general_expense', amount: 850, amountHalalas: 85000, date: '2026-11-09', year: 2026, sourceType: 'general_expense', sourceId: 'exp-1', description: 'ضيافة الاجتماع الدوري للأعضاء', idempotencyKey: 'idem-exp-1', createdAt: new Date() },
    { id: 'tx-exp-2', direction: 'expense', category: 'general_expense', amount: 1500, amountHalalas: 150000, date: '2026-11-02', year: 2026, sourceType: 'general_expense', sourceId: 'exp-2', description: 'دعم علاجي طارئ لأحد الأعضاء', idempotencyKey: 'idem-exp-2', createdAt: new Date() },
    { id: 'tx-exp-3', direction: 'expense', category: 'general_expense', amount: 420, amountHalalas: 42000, date: '2026-10-20', year: 2026, sourceType: 'general_expense', sourceId: 'exp-3', description: 'رسوم طباعة كتيب الصندوق والسجلات', idempotencyKey: 'idem-exp-3', createdAt: new Date() },
    { id: 'tx-exp-4', direction: 'expense', category: 'general_expense', amount: 680, amountHalalas: 68000, date: '2026-10-11', year: 2026, sourceType: 'general_expense', sourceId: 'exp-4', description: 'صيانة أجهزة التكييف في المجلس العائلي', idempotencyKey: 'idem-exp-4', createdAt: new Date() },
    { id: 'tx-exp-5', direction: 'expense', category: 'general_expense', amount: 800, amountHalalas: 80000, date: '2026-09-25', year: 2026, sourceType: 'general_expense', sourceId: 'exp-5', description: 'مساهمة دعم أسري موسمي', idempotencyKey: 'idem-exp-5', createdAt: new Date() },
  ];

  const batch = db.batch();
  for (const tx of transactions) {
    const ref = db.collection('cash_transactions').doc(tx.id);
    batch.set(ref, tx);
  }
  await batch.commit();
  console.log(`Seeded ${transactions.length} cash_transactions`);
}

async function seedQittat() {
  console.log('Seeding qittat...');
  const qittat = [
    { id: 'qit-1', name: 'قطة اجتماع العيد السنوي', reason: 'إيجار استراحة وضيافة اللقاء العائلي السنوي', description: 'تغطية تكاليف استئجار قاعة واستراحة اللقاء السنوي لذوي محسن شاملة الضيافة والعشاء والتجهيزات الصوتية.', createdAt: '2026-10-15', totalAmount: 12000, distributionMode: 'equal', status: 'قيد التحصيل', participants: [
      { memberId: 'mem-1', memberName: 'محمد محسن', shareAmount: 1500, paidAmount: 1500, status: 'سدد كامل المبلغ' },
      { memberId: 'mem-2', memberName: 'أحمد Abdullah', shareAmount: 1500, paidAmount: 1500, status: 'سدد كامل المبلغ' },
      { memberId: 'mem-5', memberName: 'فهد علي', shareAmount: 1500, paidAmount: 1500, status: 'سدد كامل المبلغ' },
      { memberId: 'mem-6', memberName: 'عبدالرحمن صالح', shareAmount: 1500, paidAmount: 1500, status: 'سدد كامل المبلغ' },
      { memberId: 'mem-8', memberName: 'تركي Abdullah', shareAmount: 1500, paidAmount: 1000, status: 'دفع جزئياً' },
      { memberId: 'mem-11', memberName: 'سلمان صالح', shareAmount: 1500, paidAmount: 1500, status: 'سدد كامل المبلغ' },
      { memberId: 'mem-13', memberName: 'بندر محسن', shareAmount: 1500, paidAmount: 1000, status: 'دفع جزئياً' },
      { memberId: 'mem-3', memberName: 'خالد محمد', shareAmount: 1500, paidAmount: 0, status: 'لم يدفع' },
    ]},
    { id: 'qit-2', name: 'قطة رحلة العلا العائلية', reason: 'رحلة شباب وأعضاء الأسرة الشتوية', description: 'تجهيز المخيم والمواصلات والوجبات لرحلة الأسرة الشتوية لمدة ثلاثة أيام.', createdAt: '2026-11-01', totalAmount: 6000, distributionMode: 'equal', status: 'قيد التحصيل', participants: [
      { memberId: 'mem-1', memberName: 'محمد محسن', shareAmount: 1000, paidAmount: 1000, status: 'سدد كامل المبلغ' },
      { memberId: 'mem-4', memberName: 'عبدالله حسن', shareAmount: 1000, paidAmount: 500, status: 'دفع جزئياً' },
      { memberId: 'mem-8', memberName: 'تركي Abdullah', shareAmount: 1000, paidAmount: 1000, status: 'سدد كامل المبلغ' },
      { memberId: 'mem-10', memberName: 'سلطان فهد', shareAmount: 1000, paidAmount: 1000, status: 'سدد كامل المبلغ' },
      { memberId: 'mem-14', memberName: 'مشعل تركي', shareAmount: 1000, paidAmount: 0, status: 'لم يدفع' },
      { memberId: 'mem-16', memberName: 'يزيد خالد', shareAmount: 1000, paidAmount: 500, status: 'دفع جزئياً' },
    ]},
    { id: 'qit-3', name: 'قطة استراحة نهاية الشهر', reason: 'استئجار استراحة عائلية وضيافة لخمسة مشاركين', description: 'قطة استراحة بقيمة 1,000 ريال موزعة بالتساوي على 5 أعضاء بواقع 200 ريال لكل مشارك.', createdAt: '2026-11-10', totalAmount: 1000, distributionMode: 'equal', status: 'قيد التحصيل', participants: [
      { memberId: 'mem-1', memberName: 'محمد محسن', shareAmount: 200, paidAmount: 200, status: 'سدد كامل المبلغ' },
      { memberId: 'mem-2', memberName: 'أحمد Abdullah', shareAmount: 200, paidAmount: 200, status: 'سدد كامل المبلغ' },
      { memberId: 'mem-4', memberName: 'عبدالله حسن', shareAmount: 200, paidAmount: 100, status: 'دفع جزئياً' },
      { memberId: 'mem-7', memberName: 'ناصر أحمد', shareAmount: 200, paidAmount: 0, status: 'لم يدفع' },
      { memberId: 'mem-8', memberName: 'تركي Abdullah', shareAmount: 200, paidAmount: 200, status: 'سدد كامل المبلغ' },
    ]},
  ];

  const batch = db.batch();
  for (const qitta of qittat) {
    const ref = db.collection('qittat').doc(qitta.id);
    batch.set(ref, qitta);
  }
  await batch.commit();
  console.log(`Seeded ${qittat.length} qittat`);
}

async function seedMarriageAids() {
  console.log('Seeding marriage_aids...');
  const aids = [
    { id: 'mar-1', memberId: 'mem-8', memberName: 'تركي Abdullah', nationalId: '1081726354', birthDate: '1993-09-11', amount: 5000, dueDate: '2026-05-15', disbursementDate: '2026-05-20', status: 'تم الصرف', notes: 'تم تسليم المعونة بحضور رئيس المجموعة.', cashTransactionId: 'tx-mar-1' },
    { id: 'mar-2', memberId: 'mem-10', memberName: 'سلطان فهد', nationalId: '1102938475', birthDate: '1998-06-25', amount: 5000, dueDate: '2026-11-25', disbursementDate: '—', status: 'مستحقة', notes: 'تم اعتماد عقد النكاح وجاهزة للصرف في موعدها.' },
    { id: 'mar-3', memberId: 'mem-14', memberName: 'مشعل تركي', nationalId: '1123948571', birthDate: '2001-07-04', amount: 5000, dueDate: '2026-12-18', disbursementDate: '—', status: 'قيد الانتظار', notes: 'تم تقديم الطلب وبانتظار استكمال الأوراق.' },
    { id: 'mar-4', memberId: 'mem-15', memberName: 'ماجد حسن', nationalId: '1067382910', birthDate: '1989-05-29', amount: 5000, dueDate: '2026-03-10', disbursementDate: '2026-03-12', status: 'تم الصرف', notes: 'صرف معونة الزواج وفق لائحة عام 2026.', cashTransactionId: 'tx-mar-4' },
    { id: 'mar-5', memberId: 'mem-3', memberName: 'خالد محمد', nationalId: '1089347120', birthDate: '1991-03-08', amount: 5000, dueDate: '2026-01-15', disbursementDate: '2026-01-20', status: 'تم الصرف', notes: 'تم الصرف بالكامل.', cashTransactionId: 'tx-mar-5' },
  ];

  const batch = db.batch();
  for (const aid of aids) {
    const ref = db.collection('marriage_aids').doc(aid.id);
    batch.set(ref, aid);
  }
  await batch.commit();
  console.log(`Seeded ${aids.length} marriage_aids`);
}

async function seedExpenses() {
  console.log('Seeding expenses...');
  const expenses = [
    { id: 'exp-1', operationNumber: 'EXP-2026-0041', year: 2026, title: 'ضيافة الاجتماع الدوري للأعضاء', reason: 'توفير القهوة والضيافة لاجتماع مجلس الصندوق الربع سنوي', category: 'ضيافة ومناسبات', amount: 850, balanceBefore: 9900, balanceAfter: 9050, date: '2026-11-09', recordedBy: 'محمد محسن', notes: 'فاتورة رقم 4412 مرفقة في ملف المصروفات.', cashTransactionId: 'tx-exp-1' },
    { id: 'exp-2', operationNumber: 'EXP-2026-0040', year: 2026, title: 'دعم علاجي طارئ لأحد الأعضاء', reason: 'مساهمة طبية عاجلة معتمدة من إدارة الصندوق', category: 'مساعدات عاجلة', amount: 1500, balanceBefore: 9050, balanceAfter: 7550, date: '2026-11-02', recordedBy: 'محمد محسن', notes: 'موافقة لجنة الصندوق بتاريخ 2026-11-01.', cashTransactionId: 'tx-exp-2' },
    { id: 'exp-3', operationNumber: 'EXP-2026-0039', year: 2026, title: 'رسوم طباعة كتيب الصندوق والسجلات', reason: 'تجهيز السجلات والملفات السنوية لرؤساء المجموعات', category: 'تشغيل وإدارة', amount: 420, balanceBefore: 7550, balanceAfter: 7130, date: '2026-10-20', recordedBy: 'أحمد Abdullah', notes: 'مطبعة الإتقان.', cashTransactionId: 'tx-exp-3' },
    { id: 'exp-4', operationNumber: 'EXP-2026-0038', year: 2026, title: 'صيانة أجهزة التكييف في المجلس العائلي', reason: 'صيانة دورية قبل موسم الشتاء', category: 'صيانة ومرافق', amount: 680, balanceBefore: 7130, balanceAfter: 6450, date: '2026-10-11', recordedBy: 'فهد علي', notes: 'تم الفحص والتشغيل.', cashTransactionId: 'tx-exp-4' },
    { id: 'exp-5', operationNumber: 'EXP-2026-0037', year: 2026, title: 'مساهمة دعم أسري موسمي', reason: 'توفير احتياجات دراسية ومستلزمات للأسر المستحقة', category: 'دعم أسري', amount: 800, balanceBefore: 6450, balanceAfter: 5650, date: '2026-09-25', recordedBy: 'محمد محسن', notes: 'ضمن بند التكافل الأسري.', cashTransactionId: 'tx-exp-5' },
  ];

  const batch = db.batch();
  for (const exp of expenses) {
    const ref = db.collection('expenses').doc(exp.id);
    batch.set(ref, exp);
  }
  await batch.commit();
  console.log(`Seeded ${expenses.length} expenses`);
}

async function seedFundSettings() {
  console.log('Seeding fund_settings...');
  const settings = {
    fundName: 'صندوق الإشراف',
    subName: 'ذوي محسن',
    currency: 'ر.س',
    city: 'الرياض',
    notifyOnPayment: true,
    notifyOnOverdue: true,
    notifyOnMarriageAid: true,
    monthlyReminderDay: 25,
    compactTables: false,
  };

  await db.collection('fund_settings').doc('config').set(settings);
  console.log('Seeded fund_settings');
}

async function seedAll() {
  console.log('Starting emulator data seeding...\n');
  
  await seedSystemUsers();
  await seedGroups();
  await seedMembers();
  await seedMemberDirectory();
  await seedYearConfigs();
  await seedSubscriptions();
  await seedPayments();
  await seedCashTransactions();
  await seedQittat();
  await seedMarriageAids();
  await seedExpenses();
  await seedFundSettings();
  
  console.log('\n✅ All data seeded successfully!');
}

seedAll().catch(console.error);