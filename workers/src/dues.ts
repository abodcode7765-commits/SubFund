import { getAdminDb } from './firebase-admin';
import { verifyIdToken, requireFundManager, DecodedToken } from './auth';
import * as admin from 'firebase-admin';

function toDues(docSnap: any): any {
  const data = docSnap.data();
  return {
    id: docSnap.id,
    ...data,
    amountHalalas: data.amount_halalas ?? data.amountHalalas ?? 0,
    paidAmountHalalas: data.paid_amount_halalas ?? data.paidAmountHalalas ?? 0,
    remainingHalalas: data.remaining_halalas ?? data.remainingHalalas ?? 0,
    createdAt: data.created_at?.toDate?.()?.toISOString().split('T')[0] ?? '',
    updatedAt: data.updated_at?.toDate?.()?.toISOString().split('T')[0] ?? '',
  };
}

export async function listDues(decoded: DecodedToken, filters?: { year?: number; groupId?: string; memberId?: string; type?: string; status?: string }): Promise<any[]> {
  if (decoded.status !== 'نشط') throw new Error('FORBIDDEN: Inactive user');
  
  let query: any = getAdminDb().collection('dues').orderBy('created_at', 'desc');
  
  if (filters?.year) query = query.where('year', '==', filters.year);
  if (filters?.groupId) query = query.where('group_id', '==', filters.groupId);
  if (filters?.memberId) query = query.where('member_id', '==', filters.memberId);
  if (filters?.type) query = query.where('type', '==', filters.type);
  if (filters?.status) query = query.where('status', '==', filters.status);
  
  // Group leaders see only their group
  if (decoded.role === 'رئيس المجموعة' && decoded.group_id) {
    query = query.where('group_id', '==', decoded.group_id);
  }
  
  const snap = await query.limit(500).get();
  return snap.docs.map(toDues);
}

export async function getDuesByMemberYear(decoded: DecodedToken, memberId: string, year: number): Promise<any[]> {
  if (decoded.status !== 'نشط') throw new Error('FORBIDDEN: Inactive user');
  
  const snap = await getAdminDb()
    .collection('dues')
    .where('member_id', '==', memberId)
    .where('year', '==', year)
    .orderBy('type', 'asc')
    .orderBy('month_index', 'asc')
    .get();
  
  return snap.docs.map(toDues);
}

export async function createDuesForYear(decoded: DecodedToken, year: number) {
  await requireFundManager(decoded);
  
  // Get year config
  const configDoc = await getAdminDb().collection('year_configs').doc(String(year)).get();
  if (!configDoc.exists) throw new Error('إعدادات السنة غير موجودة. أنشئها أولاً.');
  
  const config = configDoc.data()!;
  const { foundingFee, monthlyFee, monthsCount } = config;
  
  // Get active members
  const membersSnap = await getAdminDb()
    .collection('members')
    .where('member_status', '==', 'نشط')
    .get();
  
  if (membersSnap.empty) throw new Error('لا يوجد أعضاء نشطون');
  
  // Check if dues already exist for this year
  const existingDues = await getAdminDb().collection('dues').where('year', '==', year).limit(1).get();
  if (!existingDues.empty) {
    throw new Error('مستحقات هذه السنة موجودة بالفعل. استخدم التحديث بدلاً من الإنشاء.');
  }
  
  const batch = getAdminDb().batch();
  let created = 0;
  const now = admin.firestore.Timestamp.now();
  
  for (const memberDoc of membersSnap.docs) {
    const member = memberDoc.data()!;
    const memberId = memberDoc.id;
    
    // Create founding dues
    const foundingDuesRef = getAdminDb().collection('dues').doc();
    batch.set(foundingDuesRef, {
      member_id: memberId,
      member_name: member.name,
      group_id: member.group_id,
      group_name: member.group_name,
      year,
      type: 'founding',
      month_index: null,
      amount_halalas: foundingFee * 100,
      paid_amount_halalas: 0,
      remaining_halalas: foundingFee * 100,
      status: 'unpaid',
      created_at: admin.firestore.FieldValue.serverTimestamp(),
      updated_at: admin.firestore.FieldValue.serverTimestamp(),
    });
    created++;
    
    // Create monthly dues
    for (let m = 0; m < monthsCount; m++) {
      const monthlyDuesRef = getAdminDb().collection('dues').doc();
      batch.set(monthlyDuesRef, {
        member_id: memberId,
        member_name: member.name,
        group_id: member.group_id,
        group_name: member.group_name,
        year,
        type: 'monthly',
        month_index: m,
        amount_halalas: monthlyFee * 100,
        paid_amount_halalas: 0,
        remaining_halalas: monthlyFee * 100,
        status: 'unpaid',
        created_at: admin.firestore.FieldValue.serverTimestamp(),
        updated_at: admin.firestore.FieldValue.serverTimestamp(),
      });
      created++;
    }
  }
  
  await batch.commit();
  
  await getAdminDb().collection('audit_logs').add({
    action: 'dues_created',
    performedByUid: decoded.uid,
    targetUserId: String(year),
    timestamp: new Date(),
    details: { year, membersCount: membersSnap.size, duesCreated: created },
  });
  
  return { success: true, created, message: `تم إنشاء ${created} مستحق لـ ${membersSnap.size} عضو للسنة ${year}` };
}

export async function updateDuesStatus(
  decoded: DecodedToken,
  duesId: string,
  data: { paidAmountHalalas: number; status?: string }
) {
  await requireFundManager(decoded);
  
  const duesRef = getAdminDb().collection('dues').doc(duesId);
  const duesSnap = await duesRef.get();
  if (!duesSnap.exists) throw new Error('المستحق غير موجود');
  
  const duesData = duesSnap.data()!;
  const totalAmount = duesData.amount_halalas ?? 0;
  const paidAmount = data.paidAmountHalalas ?? 0;
  
  if (paidAmount < 0 || paidAmount > totalAmount) {
    throw new Error('مبلغ الدفع غير صحيح');
  }
  
  const remaining = totalAmount - paidAmount;
  let status = data.status;
  if (!status) {
    if (paidAmount === 0) status = 'unpaid';
    else if (paidAmount >= totalAmount) status = 'paid';
    else status = 'partial';
  }
  
  await duesRef.update({
    paid_amount_halalas: paidAmount,
    remaining_halalas: remaining,
    status,
    updated_at: admin.firestore.FieldValue.serverTimestamp(),
  });
  
  return { success: true, remaining, status };
}

export async function refreshDues(decoded: DecodedToken, year: number) {
  await requireFundManager(decoded);
  
  // Get year config
  const configDoc = await getAdminDb().collection('year_configs').doc(String(year)).get();
  if (!configDoc.exists) throw new Error('إعدادات السنة غير موجودة');
  
  const config = configDoc.data()!;
  const { foundingFee, monthlyFee, monthsCount } = config;
  
  // Get all active members
  const membersSnap = await getAdminDb()
    .collection('members')
    .where('member_status', '==', 'نشط')
    .get();
  
  const batch = getAdminDb().batch();
  let created = 0;
  let skipped = 0;
  
  for (const memberDoc of membersSnap.docs) {
    const member = memberDoc.data()!;
    const memberId = memberDoc.id;
    
    // Check if dues already exist for this member/year
    const existingDues = await getAdminDb()
      .collection('dues')
      .where('member_id', '==', memberId)
      .where('year', '==', year)
      .limit(1)
      .get();
    
    if (!existingDues.empty) {
      skipped++;
      continue;
    }
    
    // Create founding dues
    const foundingDuesRef = getAdminDb().collection('dues').doc();
    batch.set(foundingDuesRef, {
      member_id: memberId,
      member_name: member.name,
      group_id: member.group_id,
      group_name: member.group_name,
      year,
      type: 'founding',
      month_index: null,
      amount_halalas: config.foundingFee * 100,
      paid_amount_halalas: 0,
      remaining_halalas: config.foundingFee * 100,
      status: 'unpaid',
      created_at: admin.firestore.FieldValue.serverTimestamp(),
      updated_at: admin.firestore.FieldValue.serverTimestamp(),
    });
    created++;
    
    // Create monthly dues
    for (let m = 0; m < config.monthsCount; m++) {
      const monthlyDuesRef = getAdminDb().collection('dues').doc();
      batch.set(monthlyDuesRef, {
        member_id: memberId,
        member_name: member.name,
        group_id: member.group_id,
        group_name: member.group_name,
        year,
        type: 'monthly',
        month_index: m,
        amount_halalas: config.monthlyFee * 100,
        paid_amount_halalas: 0,
        remaining_halalas: config.monthlyFee * 100,
        status: 'unpaid',
        created_at: admin.firestore.FieldValue.serverTimestamp(),
        updated_at: admin.firestore.FieldValue.serverTimestamp(),
      });
      created++;
    }
  }
  
  if (created > 0) {
    await batch.commit();
  }
  
  return { 
    success: true, 
    created, 
    skipped, 
    message: `تم تحديث المستحقات: ${created} جديد، ${skipped} تم تخطيها` 
  };
}