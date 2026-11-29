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

function toCashTransaction(docSnap: any): any {
  const data = docSnap.data();
  return {
    id: docSnap.id,
    direction: data.direction,
    category: data.category,
    amount: data.amount ?? fromHalalas(data.amount_halalas ?? 0),
    amount_halalas: data.amount_halalas ?? toHalalas(data.amount ?? 0),
    date: data.date,
    year: data.year,
    member_id: data.member_id,
    member_name: data.member_name,
    group_id: data.group_id,
    group_name: data.group_name,
    source_type: data.source_type,
    source_id: data.source_id,
    description: data.description,
    notes: data.notes,
    recorded_by: data.recorded_by,
    idempotency_key: data.idempotency_key,
    running_balance_halalas: data.running_balance_halalas ?? 0,
    created_at: data.created_at?.toDate?.()?.toISOString() ?? '',
  };
}

export async function listCashTransactions(
  decoded: DecodedToken,
  filters?: {
    year?: number;
    memberId?: string;
    groupId?: string;
    category?: string;
    direction?: string;
    dateFrom?: string;
    dateTo?: string;
    limit?: number;
  }
): Promise<any[]> {
  await requireFundManager(decoded);

  let query: any = getAdminDb().collection('cash_transactions').orderBy('created_at', 'desc');

  if (filters?.year) query = query.where('year', '==', filters.year);
  if (filters?.memberId) query = query.where('member_id', '==', filters.memberId);
  if (filters?.groupId) query = query.where('group_id', '==', filters.groupId);
  if (filters?.category) query = query.where('category', '==', filters.category);
  if (filters?.direction) query = query.where('direction', '==', filters.direction);
  if (filters?.dateFrom) query = query.where('date', '>=', filters.dateFrom);
  if (filters?.dateTo) query = query.where('date', '<=', filters.dateTo);

  const limit = filters?.limit || 500;
  const snap = await query.limit(limit).get();

  return snap.docs.map(toCashTransaction);
}

export async function getCashTransactionsByYear(
  decoded: DecodedToken,
  year: number
): Promise<any[]> {
  await requireFundManager(decoded);

  const snap = await getAdminDb()
    .collection('cash_transactions')
    .where('year', '==', year)
    .orderBy('created_at', 'desc')
    .get();

  return snap.docs.map(toCashTransaction);
}

export async function getCashTransactionsByMember(
  decoded: DecodedToken,
  memberId: string
): Promise<any[]> {
  await requireFundManager(decoded);

  const snap = await getAdminDb()
    .collection('cash_transactions')
    .where('member_id', '==', memberId)
    .orderBy('created_at', 'desc')
    .get();

  return snap.docs.map(toCashTransaction);
}

export async function getCashTransactionsByGroup(
  decoded: DecodedToken,
  groupId: string
): Promise<any[]> {
  await requireFundManager(decoded);

  const snap = await getAdminDb()
    .collection('cash_transactions')
    .where('group_id', '==', groupId)
    .orderBy('created_at', 'desc')
    .get();

  return snap.docs.map(toCashTransaction);
}

export async function checkCashTransactionIdempotency(
  decoded: DecodedToken,
  idempotencyKey: string
): Promise<string | null> {
  await requireFundManager(decoded);

  if (!idempotencyKey) return null;

  const snap = await getAdminDb()
    .collection('financial_transactions')
    .where('idempotency_key', '==', idempotencyKey)
    .limit(1)
    .get();

  if (snap.empty) return null;
  return snap.docs[0].id;
}

export async function createCashTransactionAtomic(
  decoded: DecodedToken,
  data: {
    direction: 'income' | 'expense';
    category: string;
    amount: number;
    date: string;
    year: number;
    memberId?: string;
    memberName?: string;
    groupId?: string;
    groupName?: string;
    sourceType: string;
    sourceId: string;
    description?: string;
    notes?: string;
    idempotencyKey: string;
  }
): Promise<{ success: boolean; transactionId?: string; runningBalance?: number; message: string }> {
  await requireFundManager(decoded);

  const {
    direction,
    category,
    amount,
    date,
    year,
    memberId,
    memberName,
    groupId,
    groupName,
    sourceType,
    sourceId,
    description,
    notes,
    idempotencyKey,
  } = data;

  if (!direction || !category || !amount || !date || !year || !sourceType || !sourceId || !idempotencyKey) {
    throw new Error('جميع الحقول مطلوبة');
  }
  if (amount <= 0) throw new Error('المبلغ يجب أن يكون أكبر من صفر');

  const db = getAdminDb();
  const amountHalalas = toHalalas(amount);

  // Check idempotency
  const existing = await db.collection('financial_transactions').doc(idempotencyKey).get();
  if (existing.exists) {
    throw new Error('تم تسجيل هذه الحركة النقدية مسبقاً (مفتاح التكرار موجود)');
  }

  // Get current running balance
  const latestTx = await db.collection('cash_transactions')
    .orderBy('created_at', 'desc')
    .limit(1)
    .get();

  let runningBalanceHalalas = 0;
  if (!latestTx.empty) {
    runningBalanceHalalas = latestTx.docs[0].data().running_balance_halalas ?? 0;
  }

  const newRunningBalance = direction === 'income'
    ? runningBalanceHalalas + amountHalalas
    : runningBalanceHalalas - amountHalalas;

  const transactionId = crypto.randomUUID();

  await db.runTransaction(async (transaction) => {
    // Create cash transaction
    transaction.set(db.collection('cash_transactions').doc(transactionId), {
      direction,
      category,
      amount,
      amount_halalas: amountHalalas,
      date,
      year,
      member_id: memberId ?? null,
      member_name: memberName ?? null,
      group_id: groupId ?? null,
      group_name: groupName ?? null,
      source_type: sourceType,
      source_id: sourceId,
      description: description ?? '',
      notes: notes ?? '',
      recorded_by: decoded.uid,
      idempotency_key: idempotencyKey,
      running_balance_halalas: newRunningBalance,
      created_at: admin.firestore.FieldValue.serverTimestamp(),
    });

    // Record idempotency
    transaction.set(db.collection('financial_transactions').doc(idempotencyKey), {
      idempotency_key: idempotencyKey,
      type: 'cash_transaction',
      reference_id: transactionId,
      amount_halalas: amountHalalas,
      direction,
      category,
      created_at: admin.firestore.FieldValue.serverTimestamp(),
    });
  });

  return {
    success: true,
    transactionId,
    runningBalance: fromHalalas(newRunningBalance),
    message: 'تم إنشاء الحركة النقدية بنجاح',
  };
}

export async function getCashTransactionDetails(
  decoded: DecodedToken,
  transactionId: string
): Promise<any | null> {
  await requireFundManager(decoded);

  const doc = await getAdminDb().collection('cash_transactions').doc(transactionId).get();
  if (!doc.exists) return null;

  return toCashTransaction(doc);
}

export async function getFundBalance(decoded: DecodedToken): Promise<any> {
  await requireFundManager(decoded);

  const latestTx = await getAdminDb().collection('cash_transactions')
    .orderBy('created_at', 'desc')
    .limit(1)
    .get();

  let runningBalanceHalalas = 0;
  if (!latestTx.empty) {
    runningBalanceHalalas = latestTx.docs[0].data().running_balance_halalas ?? 0;
  }

  const incomeSnap = await getAdminDb().collection('cash_transactions')
    .where('direction', '==', 'income')
    .get();

  const expenseSnap = await getAdminDb().collection('cash_transactions')
    .where('direction', '==', 'expense')
    .get();

  let totalIncomeHalalas = 0;
  incomeSnap.docs.forEach(doc => {
    totalIncomeHalalas += doc.data().amount_halalas ?? 0;
  });

  let totalExpenseHalalas = 0;
  expenseSnap.docs.forEach(doc => {
    totalExpenseHalalas += doc.data().amount_halalas ?? 0;
  });

  const byCategory: Record<string, { amount: number; count: number }> = {};
  expenseSnap.docs.forEach(doc => {
    const cat = doc.data().category || 'غير مصنف';
    if (!byCategory[cat]) byCategory[cat] = { amount: 0, count: 0 };
    byCategory[cat].amount += doc.data().amount_halalas ?? 0;
    byCategory[cat].count++;
  });

  return {
    current_balance: fromHalalas(runningBalanceHalalas),
    current_balance_halalas: runningBalanceHalalas,
    total_income: fromHalalas(totalIncomeHalalas),
    total_expense: fromHalalas(totalExpenseHalalas),
    net: fromHalalas(totalIncomeHalalas - totalExpenseHalalas),
    by_category: Object.entries(byCategory).map(([cat, data]) => ({
      category: cat,
      amount: fromHalalas(data.amount),
      amount_halalas: data.amount,
      count: data.count,
    })),
    last_updated: latestTx.docs[0]?.data().created_at?.toDate?.()?.toISOString() ?? '',
  };
}