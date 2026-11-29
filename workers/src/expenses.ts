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

export async function listExpenses(
  decoded: DecodedToken,
  filters?: { year?: number; category?: string; dateFrom?: string; dateTo?: string; limit?: number }
): Promise<any[]> {
  await requireFundManager(decoded);
  
  let query: any = getAdminDb().collection('expenses').orderBy('date', 'desc').orderBy('created_at', 'desc');
  
  if (filters?.year) query = query.where('year', '==', filters.year);
  if (filters?.category) query = query.where('category', '==', filters.category);
  if (filters?.dateFrom) query = query.where('date', '>=', filters.dateFrom);
  if (filters?.dateTo) query = query.where('date', '<=', filters.dateTo);
  
  const limit = filters?.limit || 200;
  const snap = await query.limit(limit).get();
  
  return snap.docs.map(doc => {
    const data = doc.data()!;
    return {
      id: doc.id,
      operation_number: data.operation_number,
      year: data.year,
      title: data.title,
      reason: data.reason,
      category: data.category,
      amount: data.amount,
      amount_halalas: data.amount_halalas ?? toHalalas(data.amount),
      balance_before: data.balance_before,
      balance_before_halalas: data.balance_before_halalas ?? toHalalas(data.balance_before),
      balance_after: data.balance_after,
      balance_after_halalas: data.balance_after_halalas ?? toHalalas(data.balance_after),
      date: data.date,
      recorded_by: data.recorded_by,
      cash_transaction_id: data.cash_transaction_id,
      notes: data.notes,
      created_at: data.created_at?.toDate?.()?.toISOString() ?? '',
      updated_at: data.updated_at?.toDate?.()?.toISOString() ?? '',
    };
  });
}

export async function getExpenseDetails(decoded: DecodedToken, expenseId: string): Promise<any | null> {
  await requireFundManager(decoded);
  
  const doc = await getAdminDb().collection('expenses').doc(expenseId).get();
  if (!doc.exists) return null;
  
  const data = doc.data()!;
  return {
    id: doc.id,
    operation_number: data.operation_number,
    year: data.year,
    title: data.title,
    reason: data.reason,
    category: data.category,
    amount: data.amount,
    amount_halalas: data.amount_halalas ?? toHalalas(data.amount),
    balance_before: data.balance_before,
    balance_before_halalas: data.balance_before_halalas ?? toHalalas(data.balance_before),
    balance_after: data.balance_after,
    balance_after_halalas: data.balance_after_halalas ?? toHalalas(data.balance_after),
    date: data.date,
    recorded_by: data.recorded_by,
    cash_transaction_id: data.cash_transaction_id,
    notes: data.notes,
    created_at: data.created_at?.toDate?.()?.toISOString() ?? '',
    updated_at: data.updated_at?.toDate?.()?.toISOString() ?? '',
  };
}

export async function createExpense(
  decoded: DecodedToken,
  data: {
    title: string;
    reason: string;
    category: string;
    amount: number;
    date: string;
    year?: number;
    notes?: string;
  }
) {
  await requireFundManager(decoded);
  
  const { title, reason, category, amount, date, year, notes } = data;
  
  if (!title || !reason || !category || !amount || !date) {
    throw new Error('جميع الحقول مطلوبة');
  }
  if (amount <= 0) throw new Error('المبلغ يجب أن يكون أكبر من صفر');
  
  const db = getAdminDb();
  const amountHalalas = toHalalas(amount);
  const expenseYear = year || new Date(date).getFullYear();
  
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
  const balanceAfterHalalas = runningBalanceHalalas - toHalalas(amount);
  
  const expenseId = crypto.randomUUID();
  const operationNumber = `EXP-${expenseYear}-${String(Date.now()).slice(-6)}`;
  const cashTransactionId = `tx-${expenseId}`;
  
  // Run transaction
  await db.runTransaction(async (transaction) => {
    // Create expense record
    transaction.set(db.collection('expenses').doc(expenseId), {
      id: expenseId,
      operation_number: operationNumber,
      year: expenseYear,
      title: title.trim(),
      reason: reason.trim(),
      category: category.trim(),
      amount,
      amount_halalas: toHalalas(amount),
      balance_before: fromHalalas(balanceBeforeHalalas),
      balance_before_halalas: balanceBeforeHalalas,
      balance_after: fromHalalas(balanceAfterHalalas),
      balance_after_halalas: balanceAfterHalalas,
      date,
      recorded_by: decoded.uid,
      recorded_by_name: decoded.email || 'Fund Manager',
      cash_transaction_id: cashTransactionId,
      notes: notes?.trim() || '',
      created_at: admin.firestore.FieldValue.serverTimestamp(),
      updated_at: admin.firestore.FieldValue.serverTimestamp(),
    });
    
    // Create cash transaction (expense)
    transaction.set(db.collection('cash_transactions').doc(cashTransactionId), {
      direction: 'expense',
      category: 'general_expense',
      amount,
      amount_halalas: toHalalas(amount),
      date,
      year: expenseYear,
      source_type: 'general_expense',
      source_id: expenseId,
      description: `مصروف - ${title}`,
      running_balance_halalas: balanceAfterHalalas,
      created_at: admin.firestore.FieldValue.serverTimestamp(),
    });
  });
  
  await getAdminDb().collection('audit_logs').add({
    action: 'expense_created',
    performedByUid: decoded.uid,
    targetUserId: expenseId,
    timestamp: new Date(),
    details: { title, amount, category, date },
  });
  
  return { 
    success: true, 
    expenseId, 
    operationNumber,
    balanceAfter: fromHalalas(balanceAfterHalalas),
    message: 'تم إضافة المصروف بنجاح' 
  };
}

export async function updateExpense(
  decoded: DecodedToken,
  expenseId: string,
  data: Partial<{ title: string; reason: string; category: string; amount: number; date: string; notes: string }>
) {
  await requireFundManager(decoded);
  
  const db = getAdminDb();
  const expenseRef = db.collection('expenses').doc(expenseId);
  const expenseSnap = await expenseRef.get();
  if (!expenseSnap.exists) throw new Error('المصروف غير موجود');
  
  const expenseData = expenseSnap.data()!;
  const oldAmountHalalas = expenseData.amount_halalas ?? toHalalas(expenseData.amount);
  const oldBalanceAfterHalalas = expenseData.balance_after_halalas ?? toHalalas(expenseData.balance_after);
  const oldBalanceBeforeHalalas = expenseData.balance_before_halalas ?? toHalalas(expenseData.balance_before);
  
  // If amount changed, we need to recalculate running balance
  const newAmount = data.amount !== undefined ? data.amount : expenseData.amount;
  const newAmountHalalas = toHalalas(newAmount);
  const amountDiff = newAmountHalalas - oldAmountHalalas;
  
  // Check if balance would go negative (if policy allows)
  const newBalanceAfterHalalas = oldBalanceAfterHalalas - amountDiff;
  
  const updates: Record<string, any> = { updated_at: admin.firestore.FieldValue.serverTimestamp() };
  
  if (data.title) updates.title = data.title.trim();
  if (data.reason) updates.reason = data.reason.trim();
  if (data.category) updates.category = data.category.trim();
  if (data.amount !== undefined) {
    updates.amount = newAmount;
    updates.amount_halalas = newAmountHalalas;
  }
  if (data.date) updates.date = data.date;
  if (data.notes !== undefined) updates.notes = data.notes.trim();
  
  // Update balance fields
  updates.balance_after = fromHalalas(newBalanceAfterHalalas);
  updates.balance_after_halalas = newBalanceAfterHalalas;
  
  await expenseRef.update(updates);
  
  // Update cash transaction if amount changed
  if (amountDiff !== 0) {
    const cashTxRef = db.collection('cash_transactions').doc(expenseData.cash_transaction_id);
    const cashTxSnap = await cashTxRef.get();
    if (cashTxSnap.exists) {
      await cashTxRef.update({
        amount: newAmount,
        amount_halalas: newAmountHalalas,
        running_balance_halalas: newBalanceAfterHalalas,
        updated_at: admin.firestore.FieldValue.serverTimestamp(),
      });
    }
    
    // Update subsequent transactions' running balance
    const subsequentTxs = await db.collection('cash_transactions')
      .where('created_at', '>', expenseData.created_at)
      .orderBy('created_at')
      .get();
    
    let currentBalance = newBalanceAfterHalalas;
    const batch = db.batch();
    for (const doc of subsequentTxs.docs) {
      const txData = doc.data();
      if (txData.direction === 'income') {
        currentBalance += txData.amount_halalas ?? 0;
      } else {
        currentBalance -= txData.amount_halalas ?? 0;
      }
      batch.update(doc.ref, { running_balance_halalas: currentBalance });
    }
    if (!subsequentTxs.empty) await batch.commit();
  }
  
  await getAdminDb().collection('audit_logs').add({
    action: 'expense_updated',
    performedByUid: decoded.uid,
    targetUserId: expenseId,
    timestamp: new Date(),
    details: { changedFields: Object.keys(updates), oldAmount: oldAmountHalalas / 100, newAmount: newAmount },
  });
  
  return { 
    success: true, 
    balanceAfter: fromHalalas(newBalanceAfterHalalas),
    message: 'تم تحديث المصروف بنجاح' 
  };
}

export async function deleteExpense(decoded: DecodedToken, expenseId: string) {
  await requireFundManager(decoded);
  
  const db = getAdminDb();
  const expenseRef = db.collection('expenses').doc(expenseId);
  const expenseSnap = await expenseRef.get();
  if (!expenseSnap.exists) throw new Error('المصروف غير موجود');
  
  const expenseData = expenseSnap.data()!;
  const amountHalalas = expenseData.amount_halalas ?? toHalalas(expenseData.amount);
  const oldBalanceAfterHalalas = expenseData.balance_after_halalas ?? toHalalas(expenseData.balance_after);
  
  // Soft delete - mark as deleted
  await expenseRef.update({
    deleted: true,
    deleted_at: admin.firestore.FieldValue.serverTimestamp(),
    deleted_by: decoded.uid,
    title: `[محذوف] ${expenseData.title}`,
  });
  
  // Reverse the cash transaction (add back the amount)
  const newBalanceAfterHalalas = oldBalanceAfterHalalas + amountHalalas;
  
  // Update cash transaction
  const cashTxRef = db.collection('cash_transactions').doc(expenseData.cash_transaction_id);
  const cashTxSnap = await cashTxRef.get();
  if (cashTxSnap.exists) {
    await cashTxRef.update({
      running_balance_halalas: newBalanceAfterHalalas,
      updated_at: admin.firestore.FieldValue.serverTimestamp(),
    });
  }
  
  // Update subsequent transactions
  const subsequentTxs = await db.collection('cash_transactions')
    .where('created_at', '>', expenseData.created_at)
    .orderBy('created_at')
    .get();
  
  let currentBalance = newBalanceAfterHalalas;
  const batch = db.batch();
  for (const doc of subsequentTxs.docs) {
    const txData = doc.data();
    if (txData.direction === 'income') {
      currentBalance += txData.amount_halalas ?? 0;
    } else {
      currentBalance -= txData.amount_halalas ?? 0;
    }
    batch.update(doc.ref, { running_balance_halalas: currentBalance });
  }
  if (!subsequentTxs.empty) await batch.commit();
  
  await getAdminDb().collection('audit_logs').add({
    action: 'expense_deleted',
    performedByUid: decoded.uid,
    targetUserId: expenseId,
    timestamp: new Date(),
    details: { title: expenseData.title, amount: expenseData.amount },
  });
  
  return { 
    success: true, 
    balanceAfter: fromHalalas(newBalanceAfterHalalas),
    message: 'تم حذف المصروف وتعديل الرصيد' 
  };
}

export async function getBalance(decoded: DecodedToken): Promise<any> {
  if (decoded.status !== 'نشط') throw new Error('FORBIDDEN: Inactive user');
  
  // Fund Manager sees full balance, others see limited
  if (decoded.role !== 'مدير الصندوق') {
    throw new Error('FORBIDDEN: Fund manager only for balance');
  }
  
  const latestTx = await getAdminDb().collection('cash_transactions')
    .orderBy('created_at', 'desc')
    .limit(1)
    .get();
  
  let runningBalanceHalalas = 0;
  if (!latestTx.empty) {
    runningBalanceHalalas = latestTx.docs[0].data().running_balance_halalas ?? 0;
  }
  
  // Get income/expense totals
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
  
  // By category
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
    by_category: Object.entries(byCategory).map(([cat, data]) => ({
      category: cat,
      amount: fromHalalas(data.amount),
      amount_halalas: data.amount,
      count: data.count,
    })),
    last_updated: latestTx.docs[0]?.data().created_at?.toDate?.()?.toISOString() ?? '',
  };
}