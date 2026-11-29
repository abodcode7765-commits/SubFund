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

export async function recordPaymentAtomic(
  decoded: DecodedToken,
  data: {
    memberId: string;
    year: number;
    allocatedToFounding: number;
    allocatedMonthIndices: number[];
    amount: number; // in SAR
    paymentMethod: string;
    date: string;
    notes?: string;
    idempotencyKey: string;
  }
) {
  // Allow Fund Manager or Group Leader (for their group)
  if (decoded.role !== 'مدير الصندوق' && decoded.role !== 'رئيس المجموعة') {
    throw new Error('FORBIDDEN: Fund manager or group leader only');
  }
  if (decoded.status !== 'نشط') throw new Error('FORBIDDEN: Inactive user');
  
  const {
    memberId,
    year,
    allocatedToFounding,
    allocatedMonthIndices,
    amount,
    paymentMethod,
    date,
    notes,
    idempotencyKey,
  } = data;
  
  // Validation
  if (!memberId || !year || !amount || !paymentMethod || !date || !idempotencyKey) {
    throw new Error('جميع الحقول مطلوبة');
  }
  if (amount <= 0) throw new Error('المبلغ يجب أن يكون أكبر من صفر');
  
  const db = getAdminDb();
  const amountHalalas = toHalalas(amount);
  const foundingAmountHalalas = toHalalas(allocatedToFounding);
  const monthlyAmountPerMonthHalalas = allocatedMonthIndices.length > 0 
    ? Math.floor((amountHalalas - foundingAmountHalalas) / allocatedMonthIndices.length)
    : 0;
  
  // Check idempotency key
  const existingTx = await db.collection('financial_transactions').doc(idempotencyKey).get();
  if (existingTx.exists) {
    throw new Error('تم تسجيل هذه العملية مسبقاً (مفتاح التكرار موجود)');
  }
  
  // Get member
  const memberDoc = await db.collection('members').doc(memberId).get();
  if (!memberDoc.exists) throw new Error('العضو غير موجود');
  const memberData = memberDoc.data()!;
  
  // Group leader can only record for their group
  if (decoded.role === 'رئيس المجموعة' && memberData.group_id !== decoded.group_id) {
    throw new Error('FORBIDDEN: Member not in your group');
  }
  
  // Verify dues exist and calculate due amount
  const duesSnap = await db.collection('dues')
    .where('member_id', '==', memberId)
    .where('year', '==', year)
    .get();
  
  if (duesSnap.empty) {
    throw new Error('لا توجد مستحقات لهذا العضو في هذه السنة');
  }
  
  let totalDueHalalas = 0;
  const dueUpdates: Map<string, { paidAmountHalalas: number; status: string }> = new Map();
  
  for (const duesDoc of duesSnap.docs) {
    const duesData = duesDoc.data()!;
    const duesId = duesDoc.id;
    const dueAmount = duesData.amount_halalas ?? 0;
    const alreadyPaid = duesData.paid_amount_halalas ?? 0;
    const remaining = duesData.remaining_halalas ?? (dueAmount - alreadyPaid);
    
    let allocatedForThisDue = 0;
    
    if (duesData.type === 'founding' && allocatedToFounding > 0) {
      allocatedForThisDue = Math.min(foundingAmountHalalas, remaining);
    } else if (duesData.type === 'monthly' && allocatedMonthIndices.includes(duesData.month_index ?? -1)) {
      allocatedForThisDue = Math.min(monthlyAmountPerMonthHalalas, remaining);
    }
    
    if (allocatedForThisDue > 0) {
      const newPaid = (duesData.paid_amount_halalas ?? 0) + allocatedForThisDue;
      const newRemaining = (duesData.remaining_halalas ?? (duesData.amount_halalas ?? 0) - (duesData.paid_amount_halalas ?? 0)) - allocatedForThisDue;
      let newStatus = 'partial';
      if (newPaid === 0) newStatus = 'unpaid';
      else if (newRemaining <= 0) newStatus = 'paid';
      
      dueUpdates.set(duesDoc.id, {
        paidAmountHalalas: newPaid,
        remainingHalalas: Math.max(0, newRemaining),
        status: newStatus,
      });
      totalDueHalalas += allocatedForThisDue;
    }
  }
  
  if (totalDueHalalas !== amountHalalas) {
    throw new Error(`مجموع التخصيص (${fromHalalas(totalDueHalalas)} ر.س) لا يطابق المبلغ المدخل (${amount} ر.س)`);
  }
  
  // Create payment record
  const paymentId = crypto.randomUUID();
  const paymentRef = db.collection('payments').doc(paymentId);
  
  const monthsLabel = allocatedMonthIndices.length > 0
    ? `رسوم التأسيس + أشهر: ${allocatedMonthIndices.map(i => i + 1).join(', ')}`
    : 'رسوم التأسيس فقط';
  
  const paymentData = {
    id: paymentId,
    member_id: memberId,
    member_name: memberData.name,
    national_id: memberData.national_id,
    group_id: memberData.group_id,
    group_name: memberData.group_name,
    year,
    months_label: monthsLabel,
    allocated_to_founding: allocatedToFounding,
    allocated_month_indices: allocatedMonthIndices,
    due_amount: fromHalalas(totalDueHalalas),
    amount,
    remaining_amount: 0,
    payment_method: paymentMethod,
    date,
    status: 'completed',
    notes: notes || (amount < totalDueHalalas / 100 ? `سداد جزئي بمبلغ ${amount} ر.س` : `سداد مكتمل لسنة ${year}`),
    idempotency_key: idempotencyKey,
    recorded_by: decoded.uid,
    recorded_by_name: decoded.email || 'Fund Manager',
    created_at: admin.firestore.FieldValue.serverTimestamp(),
    updated_at: admin.firestore.FieldValue.serverTimestamp(),
  };
  
  // Run transaction
  await db.runTransaction(async (transaction) => {
    // Create payment record
    transaction.set(paymentRef, paymentData);
    
    // Update dues
    for (const [duesId, updates] of dueUpdates.entries()) {
      transaction.update(db.collection('dues').doc(duesId), {
        ...updates,
        updated_at: admin.firestore.FieldValue.serverTimestamp(),
      });
    }
    
    // Create cash transaction (income)
    const cashTxRef = db.collection('cash_transactions').doc();
    const latestTx = await db.collection('cash_transactions')
      .orderBy('created_at', 'desc')
      .limit(1)
      .get();
    
    let runningBalance = 0;
    if (!latestTx.empty) {
      runningBalance = latestTx.docs[0].data().running_balance_halalas ?? 0;
    }
    runningBalance += amountHalalas;
    
    transaction.set(cashTxRef, {
      direction: 'income',
      category: 'subscription',
      amount: amount,
      amount_halalas: amountHalalas,
      date,
      year,
      member_id: memberId,
      member_name: memberData.name,
      group_id: memberData.group_id,
      group_name: memberData.group_name,
      source_type: 'subscription',
      source_id: paymentId,
      description: `سداد اشتراك - ${memberData.name} (${monthsLabel})`,
      idempotency_key: idempotencyKey,
      running_balance_halalas: runningBalance,
      created_at: admin.firestore.FieldValue.serverTimestamp(),
    });
    
    // Create idempotency record
    transaction.set(db.collection('financial_transactions').doc(idempotencyKey), {
      payment_id: paymentId,
      type: 'subscription_payment',
      amount_halalas: amountHalalas,
      created_at: admin.firestore.FieldValue.serverTimestamp(),
    });
  });
  
  // Update member directory subscription status
  await getAdminDb().collection('member_directory').doc(memberId).update({
    subscription_status: 'مسدد',
    updated_at: admin.firestore.FieldValue.serverTimestamp(),
  }).catch(() => {}); // Ignore if not exists
  
  await getAdminDb().collection('audit_logs').add({
    action: 'payment_recorded',
    performedByUid: decoded.uid,
    targetUserId: memberId,
    timestamp: new Date(),
    details: { paymentId, memberId, memberName: memberData.name, amount, year },
  });
  
  return { 
    success: true, 
    paymentId, 
    message: 'تم تسجيل السداد بنجاح' 
  };
}

export async function listPayments(
  decoded: DecodedToken,
  filters?: { memberId?: string; year?: number; groupId?: string; dateFrom?: string; dateTo?: string; limit?: number }
): Promise<any[]> {
  if (decoded.status !== 'نشط') throw new Error('FORBIDDEN: Inactive user');
  
  let query: any = getAdminDb().collection('payments').orderBy('date', 'desc').orderBy('created_at', 'desc');
  
  if (filters?.memberId) query = query.where('member_id', '==', filters.memberId);
  if (filters?.year) query = query.where('year', '==', filters.year);
  if (filters?.groupId) query = query.where('group_id', '==', filters.groupId);
  if (filters?.dateFrom) query = query.where('date', '>=', filters.dateFrom);
  if (filters?.dateTo) query = query.where('date', '<=', filters.dateTo);
  
  // Group leaders see only their group
  if (decoded.role === 'رئيس المجموعة' && decoded.group_id) {
    query = query.where('group_id', '==', decoded.group_id);
  }
  
  const limit = filters?.limit || 200;
  const snap = await query.limit(limit).get();
  
  return snap.docs.map(doc => {
    const data = doc.data();
    return {
      id: doc.id,
      ...data,
      created_at: data.created_at?.toDate?.()?.toISOString() ?? '',
      updated_at: data.updated_at?.toDate?.()?.toISOString() ?? '',
    };
  });
}

export async function getPaymentDetails(decoded: DecodedToken, paymentId: string): Promise<any | null> {
  if (decoded.status !== 'نشط') throw new Error('FORBIDDEN: Inactive user');
  
  const doc = await getAdminDb().collection('payments').doc(paymentId).get();
  if (!doc.exists) return null;
  
  const data = doc.data()!;
  
  // Group leaders see only their group
  if (decoded.role === 'رئيس المجموعة' && data.group_id !== decoded.group_id) {
    throw new Error('FORBIDDEN: Not your group');
  }
  
  return {
    id: doc.id,
    ...data,
    created_at: data.created_at?.toDate?.()?.toISOString() ?? '',
    updated_at: data.updated_at?.toDate?.()?.toISOString() ?? '',
  };
}