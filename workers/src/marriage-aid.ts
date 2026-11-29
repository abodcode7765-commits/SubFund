import { getAdminDb } from './firebase-admin';
import { verifyIdToken, requireFundManager, DecodedToken } from './auth';
import * as admin from 'firebase-admin';

function toHalalas(sar: number): number {
  const n = Number(sar);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100);
}

function fromHalalas(halalas: number): number {
  if (!Number.isFinite(halalas)) return 0;
  return Math.round(halalas) / 100;
}

export async function listMarriageAids(
  decoded: DecodedToken,
  filters?: { status?: string; year?: number; limit?: number }
): Promise<any[]> {
  await requireFundManager(decoded);
  
  let query: any = getAdminDb().collection('marriage_aids').orderBy('created_at', 'desc');
  
  if (filters?.status) query = query.where('status', '==', filters.status);
  if (filters?.year) query = query.where('year', '==', filters.year);
  
  const limit = filters?.limit || 100;
  const snap = await query.limit(limit).get();
  
  return snap.docs.map(doc => {
    const data = doc.data()!;
    return {
      id: doc.id,
      member_id: data.member_id,
      member_name: data.member_name,
      national_id: data.national_id,
      birth_date: data.birth_date,
      amount: data.amount,
      amount_halalas: data.amount_halalas ?? toHalalas(data.amount),
      due_date: data.due_date,
      disbursement_date: data.disbursement_date,
      status: data.status,
      notes: data.notes,
      cash_transaction_id: data.cash_transaction_id,
      created_at: data.created_at?.toDate?.()?.toISOString().split('T')[0] ?? '',
      updated_at: data.updated_at?.toDate?.()?.toISOString().split('T')[0] ?? '',
    };
  });
}

export async function createMarriageAid(
  decoded: DecodedToken,
  data: {
    memberId: string;
    amount: number;
    dueDate: string;
    notes?: string;
  }
) {
  await requireFundManager(decoded);
  
  const { memberId, amount, dueDate, notes } = data;
  
  if (!memberId || !amount || !dueDate) {
    throw new Error('جميع الحقول مطلوبة');
  }
  if (amount <= 0) throw new Error('المبلغ يجب أن يكون أكبر من صفر');
  
  // Verify member exists
  const memberDoc = await getAdminDb().collection('members').doc(memberId).get();
  if (!memberDoc.exists) throw new Error('العضو غير موجود');
  
  const memberData = memberDoc.data()!;
  
  const aidId = crypto.randomUUID();
  const amountHalalas = toHalalas(amount);
  
  const aidData = {
    id: aidId,
    member_id: memberId,
    member_name: memberData.name,
    national_id: memberData.national_id,
    birth_date: memberData.birth_date,
    amount,
    amount_halalas: amountHalalas,
    due_date: dueDate,
    disbursement_date: null,
    status: 'قيد الانتظار',
    notes: notes?.trim() || '',
    cash_transaction_id: null,
    created_at: admin.firestore.FieldValue.serverTimestamp(),
    updated_at: admin.firestore.FieldValue.serverTimestamp(),
    created_by: decoded.uid,
  };
  
  await getAdminDb().collection('marriage_aids').doc(aidId).set(aidData);
  
  await getAdminDb().collection('audit_logs').add({
    action: 'marriage_aid_created',
    performedByUid: decoded.uid,
    targetUserId: aidId,
    timestamp: new Date(),
    details: { memberId, memberName: memberData.name, amount, dueDate },
  });
  
  return { success: true, aidId, message: 'تم إنشاء معونة الزواج بنجاح' };
}

export async function disburseMarriageAid(
  decoded: DecodedToken,
  aidId: string,
  disbursementDate?: string
) {
  await requireFundManager(decoded);
  
  const aidRef = getAdminDb().collection('marriage_aids').doc(aidId);
  const aidSnap = await aidRef.get();
  if (!aidSnap.exists) throw new Error('معونة الزواج غير موجودة');
  
  const aidData = aidSnap.data()!;
  
  if (aidData.status === 'تم الصرف') {
    throw new Error('هذه المعونة صرفت بالفعل');
  }
  
  const amount = aidData.amount;
  const amountHalalas = toHalalas(amount);
  
  const db = getAdminDb();
  
  // Get current balance
  const latestTx = await db.collection('cash_transactions')
    .orderBy('created_at', 'desc')
    .limit(1)
    .get();
  
  let runningBalanceHalalas = 0;
  if (!latestTx.empty) {
    runningBalanceHalalas = latestTx.docs[0].data().running_balance_halalas ?? 0;
  }
  
  const balanceBeforeHalalas = runningBalanceHalalas;
  const balanceAfterHalalas = runningBalanceHalalas - amountHalalas;
  const cashTransactionId = `tx-${aidId}`;
  
  // Run transaction
  await db.runTransaction(async (transaction) => {
    // Update marriage aid
    transaction.update(aidRef, {
      status: 'تم الصرف',
      disbursement_date: disbursementDate || new Date().toISOString().split('T')[0],
      cash_transaction_id: `tx-${aidId}`,
      updated_at: admin.firestore.FieldValue.serverTimestamp(),
    });
    
    // Create cash transaction
    transaction.set(db.collection('cash_transactions').doc(cashTransactionId), {
      direction: 'expense',
      category: 'marriage_aid',
      amount: aidData.amount,
      amount_halalas: amountHalalas,
      date: disbursementDate || new Date().toISOString().split('T')[0],
      year: new Date(disbursementDate || new Date().toISOString().split('T')[0]).getFullYear(),
      member_id: aidData.member_id,
      member_name: aidData.member_name,
      source_type: 'marriage_aid',
      source_id: aidId,
      description: `معونة زواج - ${aidData.member_name}`,
      running_balance_halalas: balanceAfterHalalas,
      created_at: admin.firestore.FieldValue.serverTimestamp(),
    });
  });
  
  await getAdminDb().collection('audit_logs').add({
    action: 'marriage_aid_disbursed',
    performedByUid: decoded.uid,
    targetUserId: aidId,
    timestamp: new Date(),
    details: { memberId: aidData.member_id, memberName: aidData.member_name, amount },
  });
  
  return { 
    success: true, 
    balanceAfter: fromHalalas(balanceAfterHalalas),
    message: 'تم صرف معونة الزواج بنجاح' 
  };
}

export async function updateMarriageAid(
  decoded: DecodedToken,
  aidId: string,
  data: Partial<{ amount: number; dueDate: string; status: string; notes: string }>
) {
  await requireFundManager(decoded);
  
  const aidRef = getAdminDb().collection('marriage_aids').doc(aidId);
  const aidSnap = await aidRef.get();
  if (!aidSnap.exists) throw new Error('معونة الزواج غير موجودة');
  
  const aidData = aidSnap.data()!;
  if (aidData.status === 'تم الصرف' && data.status && data.status !== 'تم الصرف') {
    throw new Error('لا يمكن تعديل حالة معونة صرفت بالفعل');
  }
  
  const updates: Record<string, any> = { updated_at: admin.firestore.FieldValue.serverTimestamp() };
  
  if (data.amount !== undefined) {
    if (data.amount <= 0) throw new Error('المبلغ يجب أن يكون أكبر من صفر');
    updates.amount = data.amount;
    updates.amount_halalas = toHalalas(data.amount);
  }
  if (data.dueDate) updates.due_date = data.dueDate;
  if (data.status) updates.status = data.status;
  if (data.notes !== undefined) updates.notes = data.notes.trim();
  
  await aidRef.update(updates);
  
  await getAdminDb().collection('audit_logs').add({
    action: 'marriage_aid_updated',
    performedByUid: decoded.uid,
    targetUserId: aidId,
    timestamp: new Date(),
    details: { changedFields: Object.keys(updates) },
  });
  
  return { success: true, message: 'تم تحديث معونة الزواج بنجاح' };
}

export async function getMarriageAidStats(decoded: DecodedToken): Promise<any> {
  await requireFundManager(decoded);
  
  const snap = await getAdminDb().collection('marriage_aids').get();
  
  let totalApproved = 0;
  let totalDisbursed = 0;
  let pendingDisbursement = 0;
  let pendingApproval = 0;
  const byStatus: Record<string, number> = {};
  
  for (const doc of snap.docs) {
    const data = doc.data()!;
    const amountHalalas = data.amount_halalas ?? toHalalas(data.amount);
    totalApproved += amountHalalas;
    byStatus[data.status] = (byStatus[data.status] || 0) + 1;
    
    if (data.status === 'تم الصرف') {
      totalDisbursed += amountHalalas;
    } else if (data.status === 'مستحقة') {
      pendingDisbursement += amountHalalas;
    } else if (data.status === 'قيد الانتظار') {
      pendingApproval += amountHalalas;
    }
  }
  
  return {
    total_approved: fromHalalas(totalApproved),
    total_disbursed: fromHalalas(totalDisbursed),
    pending_disbursement: fromHalalas(pendingDisbursement),
    pending_approval: fromHalalas(pendingApproval),
    by_status: Object.entries(byStatus).map(([status, count]) => ({ status, count })),
  };
}