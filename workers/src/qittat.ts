import { getAdminDb } from './firebase-admin';
import { verifyIdToken, DecodedToken } from './auth';
import * as admin from 'firebase-admin';

function fromHalalas(halalas: number): number {
  if (!Number.isFinite(halalas)) return 0;
  return Math.round(halalas) / 100;
}

export async function listQittat(
  decoded: DecodedToken,
  filters?: { status?: string; limit?: number }
): Promise<any[]> {
  if (decoded.status !== 'نشط') throw new Error('FORBIDDEN: Inactive user');
  
  // Fund Manager and Qitta Manager only
  if (decoded.role !== 'مدير الصندوق' && decoded.role !== 'مسؤول القطات') {
    throw new Error('FORBIDDEN: Qitta access only for Fund Manager and Qitta Manager');
  }
  
  let query: any = getAdminDb().collection('qittat').orderBy('created_at', 'desc');
  
  if (filters?.status) query = query.where('status', '==', filters.status);
  
  const limit = filters?.limit || 100;
  const snap = await query.limit(limit).get();
  
  return snap.docs.map(doc => {
    const data = doc.data()!;
    const participants = data.participants || [];
    const totalCollected = participants.reduce((sum: number, p: any) => sum + (p.paid_amount_halalas ?? p.paid_amount ?? 0), 0);
    const totalShares = participants.reduce((sum: number, p: any) => sum + (p.share_amount_halalas ?? p.share_amount ?? 0), 0);
    const fullyPaid = participants.filter((p: any) => (p.paid_amount_halalas ?? p.paid_amount ?? 0) >= (p.share_amount_halalas ?? p.share_amount ?? 0)).length;
    const partiallyPaid = participants.filter((p: any) => {
      const paid = p.paid_amount_halalas ?? p.paid_amount ?? 0;
      const share = p.share_amount_halalas ?? p.share_amount ?? 0;
      return paid > 0 && paid < share;
    }).length;
    const unpaid = participants.filter((p: any) => (p.paid_amount_halalas ?? p.paid_amount ?? 0) === 0).length;
    
    return {
      id: doc.id,
      name: data.name,
      reason: data.reason,
      description: data.description,
      total_amount: data.total_amount,
      total_amount_halalas: data.total_amount_halalas ?? data.total_amount * 100,
      distribution_mode: data.distribution_mode,
      status: data.status,
      created_at: data.created_at?.toDate?.()?.toISOString().split('T')[0] ?? '',
      participants_count: participants.length,
      collected: fromHalalas(totalCollected),
      collected_halalas: totalCollected,
      total_shares: fromHalalas(totalShares),
      total_shares_halalas: totalShares,
      remaining: fromHalalas(totalShares - totalCollected),
      remaining_halalas: totalShares - totalCollected,
      fully_paid_count: fullyPaid,
      partially_paid_count: partiallyPaid,
      unpaid_count: unpaid,
    };
  });
}

export async function getQittaDetails(decoded: DecodedToken, qittaId: string): Promise<any | null> {
  if (decoded.status !== 'نشط') throw new Error('FORBIDDEN: Inactive user');
  if (decoded.role !== 'مدير الصندوق' && decoded.role !== 'مسؤول القطات') {
    throw new Error('FORBIDDEN');
  }
  
  const doc = await getAdminDb().collection('qittat').doc(qittaId).get();
  if (!doc.exists) return null;
  
  const data = doc.data()!;
  const participants = (data.participants || []).map((p: any) => ({
    member_id: p.member_id,
    member_name: p.member_name,
    share_amount: fromHalalas(p.share_amount_halalas ?? p.share_amount ?? 0),
    share_amount_halalas: p.share_amount_halalas ?? p.share_amount ?? 0,
    paid_amount: fromHalalas(p.paid_amount_halalas ?? p.paid_amount ?? 0),
    paid_amount_halalas: p.paid_amount_halalas ?? p.paid_amount ?? 0,
    remaining: fromHalalas((p.share_amount_halalas ?? p.share_amount ?? 0) - (p.paid_amount_halalas ?? p.paid_amount ?? 0)),
    remaining_halalas: (p.share_amount_halalas ?? p.share_amount ?? 0) - (p.paid_amount_halalas ?? p.paid_amount ?? 0),
    status: p.status,
  }));
  
  const totalShares = participants.reduce((s, p) => s + p.share_amount_halalas, 0);
  const totalPaid = participants.reduce((s, p) => s + p.paid_amount_halalas, 0);
  
  return {
    id: doc.id,
    name: data.name,
    reason: data.reason,
    description: data.description,
    total_amount: data.total_amount,
    total_amount_halalas: data.total_amount_halalas ?? data.total_amount * 100,
    distribution_mode: data.distribution_mode,
    status: data.status,
    created_at: data.created_at?.toDate?.()?.toISOString().split('T')[0] ?? '',
    participants,
    collected: fromHalalas(totalPaid),
    collected_halalas: totalPaid,
    total_shares: fromHalalas(totalShares),
    total_shares_halalas: totalShares,
    remaining: fromHalalas(totalShares - totalPaid),
    remaining_halalas: totalShares - totalPaid,
  };
}

export async function createQitta(
  decoded: DecodedToken,
  data: {
    name: string;
    reason: string;
    description?: string;
    total_amount: number;
    distribution_mode: 'equal' | 'custom';
    participants: Array<{ member_id: string; member_name: string; share_amount?: number }>;
  }
) {
  if (decoded.status !== 'نشط') throw new Error('FORBIDDEN: Inactive user');
  if (decoded.role !== 'مدير الصندوق' && decoded.role !== 'مسؤول القطات') {
    throw new Error('FORBIDDEN: Qitta access only for Fund Manager and Qitta Manager');
  }
  
  const { name, reason, description, total_amount, distribution_mode, participants } = data;
  
  if (!name || !reason || !total_amount || !distribution_mode || !participants || participants.length === 0) {
    throw new Error('جميع الحقول مطلوبة');
  }
  if (total_amount <= 0) throw new Error('المبلغ يجب أن يكون أكبر من صفر');
  
  // Validate participants
  const uniqueMemberIds = new Set(participants.map(p => p.member_id));
  if (uniqueMemberIds.size !== participants.length) {
    throw new Error('لا يمكن إضافة نفس العضو مرتين');
  }
  
  const totalAmountHalalas = Math.round(total_amount * 100);
  
  if (distribution_mode === 'equal') {
    const sharePerPerson = Math.floor(totalAmountHalalas / participants.length);
    const remainder = totalAmountHalalas % participants.length;
    
    for (let i = 0; i < participants.length; i++) {
      participants[i].share_amount = (sharePerPerson + (i < remainder ? 1 : 0)) / 100;
    }
  } else {
    // Custom distribution - validate sum equals total
    const sumShares = participants.reduce((sum, p) => sum + Math.round((p.share_amount || 0) * 100), 0);
    if (sumShares !== totalAmountHalalas) {
      throw new Error(`مجموع الأنصبة (${sumShares / 100} ر.س) لا يطابق المبلغ الإجمالي (${total_amount} ر.س)`);
    }
    for (const p of participants) {
      p.share_amount = p.share_amount || 0;
    }
  }
  
  // Validate member IDs exist
  const memberIds = participants.map(p => p.member_id);
  const membersSnap = await getAdminDb()
    .collection('members')
    .where(admin.firestore.FieldPath.documentId(), 'in', memberIds)
    .get();
  
  if (membersSnap.size !== memberIds.length) {
    throw new Error('بعض الأعضاء غير موجودين');
  }
  
  const memberMap = new Map();
  membersSnap.docs.forEach(doc => memberMap.set(doc.id, doc.data()!));
  
  const now = admin.firestore.Timestamp.now();
  const qittaId = crypto.randomUUID();
  
  const participantsWithData = participants.map((p, index) => {
    const memberData = memberMap.get(p.member_id)!;
    const shareHalalas = Math.round((p.share_amount || 0) * 100);
    return {
      member_id: p.member_id,
      member_name: p.member_name || memberData.name,
      group_id: memberData.group_id,
      group_name: memberData.group_name,
      share_amount: shareHalalas / 100,
      share_amount_halalas: shareHalalas,
      paid_amount: 0,
      paid_amount_halalas: 0,
      remaining_halalas: shareHalalas,
      status: 'unpaid',
      joined_at: now,
    };
  });
  
  const qittaData = {
    id: qittaId,
    name: name.trim(),
    reason: reason.trim(),
    description: description?.trim() || '',
    total_amount,
    total_amount_halalas: totalAmountHalalas,
    distribution_mode,
    status: 'قيد التحصيل',
    created_at: admin.firestore.FieldValue.serverTimestamp(),
    updated_at: admin.firestore.FieldValue.serverTimestamp(),
    created_by: decoded.uid,
    participants: participantsWithData,
  };
  
  await getAdminDb().collection('qittat').doc(qittaId).set(qittaData);
  
  await getAdminDb().collection('audit_logs').add({
    action: 'qitta_created',
    performedByUid: decoded.uid,
    targetUserId: qittaId,
    timestamp: new Date(),
    details: { name, total_amount, participants_count: participants.length, mode: distribution_mode },
  });
  
  return { success: true, qittaId, message: 'تم إنشاء القطة بنجاح' };
}

export async function recordQittaPayment(
  decoded: DecodedToken,
  data: {
    qittaId: string;
    memberId: string;
    amount: number; // in SAR
    notes?: string;
  }
) {
  if (decoded.status !== 'نشط') throw new Error('FORBIDDEN: Inactive user');
  if (decoded.role !== 'مدير الصندوق' && decoded.role !== 'مسؤول القطات') {
    throw new Error('FORBIDDEN');
  }
  
  const { qittaId, memberId, amount, notes } = data;
  
  if (!qittaId || !memberId || !amount) {
    throw new Error('جميع الحقول مطلوبة');
  }
  if (amount <= 0) throw new Error('المبلغ يجب أن يكون أكبر من صفر');
  
  const qittaRef = getAdminDb().collection('qittat').doc(qittaId);
  const qittaSnap = await qittaRef.get();
  if (!qittaSnap.exists) throw new Error('القطة غير موجودة');
  
  const qittaData = qittaSnap.data()!;
  const participants = qittaData.participants || [];
  const participantIndex = participants.findIndex((p: any) => p.member_id === memberId);
  
  if (participantIndex === -1) {
    throw new Error('هذا العضو ليس مشاركاً في هذه القطة');
  }
  
  const participant = participants[participantIndex];
  const shareHalalas = participant.share_amount_halalas ?? Math.round((participant.share_amount || 0) * 100);
  const paidHalalas = participant.paid_amount_halalas ?? Math.round((participant.paid_amount || 0) * 100);
  const remainingHalalas = shareHalalas - paidHalalas;
  
  const paymentAmountHalalas = Math.round(amount * 100);
  if (paymentAmountHalalas > remainingHalalas) {
    throw new Error(`المبلغ يتجاوز المتبقي (${remainingHalalas / 100} ر.س)`);
  }
  
  const newPaidHalalas = paidHalalas + paymentAmountHalalas;
  const newRemainingHalalas = shareHalalas - newPaidHalalas;
  let newStatus = 'partial';
  if (newPaidHalalas === 0) newStatus = 'unpaid';
  else if (newRemainingHalalas <= 0) newStatus = 'paid';
  
  // Update participant
  const updatedParticipants = [...participants];
  updatedParticipants[participantIndex] = {
    ...participant,
    paid_amount: (newPaidHalalas) / 100,
    paid_amount_halalas: newPaidHalalas,
    remaining_halalas: newRemainingHalalas,
    status: newStatus,
    last_payment_at: admin.firestore.FieldValue.serverTimestamp(),
    last_payment_amount_halalas: paymentAmountHalalas,
  };
  
  // Update qitta status
  const allPaid = updatedParticipants.every((p: any) => (p.paid_amount_halalas ?? p.paid_amount * 100) >= (p.share_amount_halalas ?? p.share_amount * 100));
  const anyPaid = updatedParticipants.some((p: any) => (p.paid_amount_halalas ?? p.paid_amount * 100) > 0);
  const newQittaStatus = allPaid ? 'مكتملة' : (anyPaid ? 'قيد التحصيل' : 'قيد التحصيل');
  
  await qittaRef.update({
    participants: updatedParticipants,
    status: newQittaStatus,
    updated_at: admin.firestore.FieldValue.serverTimestamp(),
  });
  
  await getAdminDb().collection('audit_logs').add({
    action: 'qitta_payment_recorded',
    performedByUid: decoded.uid,
    targetUserId: qittaId,
    timestamp: new Date(),
    details: { qittaId, memberId, amount, newStatus },
  });
  
  return { 
    success: true, 
    newStatus,
    qittaStatus: newQittaStatus,
    message: 'تم تسجيل دفعة القطة بنجاح' 
  };
}

export async function updateQitta(
  decoded: DecodedToken,
  qittaId: string,
  data: Partial<{ name: string; reason: string; description: string; status: string }>
) {
  if (decoded.status !== 'نشط') throw new Error('FORBIDDEN: Inactive user');
  if (decoded.role !== 'مدير الصندوق' && decoded.role !== 'مسؤول القطات') {
    throw new Error('FORBIDDEN');
  }
  
  const qittaRef = getAdminDb().collection('qittat').doc(qittaId);
  const qittaSnap = await qittaRef.get();
  if (!qittaSnap.exists) throw new Error('القطة غير موجودة');
  
  const updates: Record<string, any> = { updated_at: admin.firestore.FieldValue.serverTimestamp() };
  
  if (data.name) updates.name = data.name.trim();
  if (data.reason) updates.reason = data.reason.trim();
  if (data.description !== undefined) updates.description = data.description.trim();
  if (data.status) updates.status = data.status;
  
  await qittaRef.update(updates);
  
  await getAdminDb().collection('audit_logs').add({
    action: 'qitta_updated',
    performedByUid: decoded.uid,
    targetUserId: qittaId,
    timestamp: new Date(),
    details: { changedFields: Object.keys(updates) },
  });
  
  return { success: true };
}