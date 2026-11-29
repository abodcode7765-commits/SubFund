import { getAdminDb } from './firebase-admin';
import { verifyIdToken, requireFundManager, DecodedToken } from './auth';
import * as adminNs from 'firebase-admin';

function fromHalalas(halalas: number): number {
  if (!Number.isFinite(halalas)) return 0;
  return Math.round(halalas) / 100;
}

function toHalalas(sar: number): number {
  const n = Number(sar);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100);
}

export async function getDashboardStats(decoded: DecodedToken): Promise<any> {
  if (decoded.status !== 'نشط') throw new Error('FORBIDDEN: Inactive user');
  
  // Fund Manager sees all, Group Leader sees their group
  const isFundManager = decoded.role === 'مدير الصندوق';
  const groupId = isFundManager ? null : decoded.group_id;
  
  const db = getAdminDb();
  
  // Get latest cash transaction for current balance
  const latestTx = await db.collection('cash_transactions')
    .orderBy('created_at', 'desc')
    .limit(1)
    .get();
  
  let runningBalanceHalalas = 0;
  if (!latestTx.empty) {
    runningBalanceHalalas = latestTx.docs[0].data().running_balance_halalas ?? 0;
  }
  
  // Total members
  let membersQuery = db.collection('members').where('member_status', '==', 'نشط');
  if (groupId) membersQuery = membersQuery.where('group_id', '==', groupId);
  const membersSnap = await membersQuery.get();
  const totalMembers = membersSnap.size;
  
  // Total groups
  const groupsSnap = await db.collection('groups')
    .where('archived', '==', false)
    .where('deleted', '==', false)
    .get();
  const totalGroups = groupId ? groupsSnap.docs.filter(g => g.id === groupId).length : groupsSnap.size;
  
  // Dues stats for current year
  const currentYear = new Date().getFullYear();
  let duesQuery = db.collection('dues').where('year', '==', currentYear);
  if (groupId) duesQuery = duesQuery.where('group_id', '==', groupId);
  const duesSnap = await duesQuery.get();
  
  let totalDueHalalas = 0;
  let totalPaidHalalas = 0;
  let overdueHalalas = 0;
  let paidCount = 0;
  let partialCount = 0;
  let unpaidCount = 0;
  
  duesSnap.docs.forEach(doc => {
    const data = doc.data()!;
    const amount = data.amount_halalas ?? 0;
    const paid = data.paid_amount_halalas ?? 0;
    const remaining = data.remaining_halalas ?? 0;
    const status = data.status;
    
    totalDueHalalas += amount;
    totalPaidHalalas += paid;
    
    if (remaining > 0) {
      overdueHalalas += remaining;
      if (status === 'unpaid') unpaidCount++;
      else if (status === 'partial') partialCount++;
      else if (status === 'overdue') unpaidCount++; // treat as unpaid for count
    } else {
      paidCount++;
    }
  });
  
  // Income/Expense totals
  const incomeSnap = await db.collection('cash_transactions')
    .where('direction', '==', 'income')
    .get();
  
  const expenseSnap = await db.collection('cash_transactions')
    .where('direction', '==', 'expense')
    .get();
  
  let totalIncomeHalalas = 0;
  incomeSnap.docs.forEach(doc => { totalIncomeHalalas += doc.data().amount_halalas ?? 0; });
  
  let totalExpenseHalalas = 0;
  expenseSnap.docs.forEach(doc => { totalExpenseHalalas += doc.data().amount_halalas ?? 0; });
  
  // Qittat stats
  const qittatSnap = await db.collection('qittat').get();
  let qittatTotalHalalas = 0;
  let qittatCollectedHalalas = 0;
  qittatSnap.docs.forEach(doc => {
    const data = doc.data()!;
    qittatTotalHalalas += data.total_amount_halalas ?? data.total_amount * 100;
    const participants = data.participants || [];
    participants.forEach((p: any) => {
      qittatCollectedHalalas += p.paid_amount_halalas ?? Math.round((p.paid_amount || 0) * 100);
    });
  });
  
  // Marriage aid stats
  const marriageAidSnap = await db.collection('marriage_aids').get();
  let totalApprovedHalalas = 0;
  let disbursedHalalas = 0;
  marriageAidSnap.docs.forEach(doc => {
    const data = doc.data()!;
    const amountHalalas = data.amount_halalas ?? toHalalas(data.amount);
    totalApprovedHalalas += amountHalalas;
    if (data.status === 'تم الصرف') {
      disbursedHalalas += amountHalalas;
    }
  });
  
  return {
    current_balance: fromHalalas(runningBalanceHalalas),
    total_members: totalMembers,
    total_groups: totalGroups,
    current_year: currentYear,
    dues: {
      total_due: fromHalalas(totalDueHalalas),
      total_paid: fromHalalas(totalPaidHalalas),
      overdue: fromHalalas(overdueHalalas),
      paid_count: paidCount,
      partial_count: partialCount,
      unpaid_count: unpaidCount,
      collection_rate: totalDueHalalas > 0 ? (totalPaidHalalas / totalDueHalalas * 100).toFixed(1) : '0.0',
    },
    financial: {
      total_income: fromHalalas(totalIncomeHalalas),
      total_expense: fromHalalas(totalExpenseHalalas),
      net: fromHalalas(totalIncomeHalalas - totalExpenseHalalas),
    },
    qittat: {
      total: fromHalalas(qittatTotalHalalas),
      collected: fromHalalas(qittatTotalHalalas - (qittatTotalHalalas - qittatCollectedHalalas)),
      pending: fromHalalas(qittatTotalHalalas - qittatCollectedHalalas),
    },
    marriage_aid: {
      total_approved: fromHalalas(totalApprovedHalalas),
      disbursed: fromHalalas(disbursedHalalas),
      pending: fromHalalas(totalApprovedHalalas - disbursedHalalas),
    },
  };
}

export async function getFinancialReport(
  decoded: DecodedToken,
  params: { year?: number; groupId?: string; dateFrom?: string; dateTo?: string }
): Promise<any> {
  await requireFundManager(decoded);
  
  const { year, groupId, dateFrom, dateTo } = params;
  const db = getAdminDb();
  
  // Income (payments)
  let incomeQuery = db.collection('payments');
  if (year) incomeQuery = incomeQuery.where('year', '==', year);
  if (groupId) incomeQuery = incomeQuery.where('group_id', '==', groupId);
  if (dateFrom) incomeQuery = incomeQuery.where('date', '>=', dateFrom);
  if (dateTo) incomeQuery = incomeQuery.where('date', '<=', dateTo);
  
  const incomeSnap = await incomeQuery.get();
  
  const incomeByMonth: Record<string, number> = {};
  const incomeByCategory: Record<string, number> = { subscription: 0 };
  let totalIncome = 0;
  
  incomeSnap.docs.forEach(doc => {
    const data = doc.data()!;
    const amount = data.amount ?? 0;
    totalIncome += amount;
    const month = data.date?.substring(0, 7) || 'unknown';
    incomeByMonth[month] = (incomeByMonth[month] || 0) + amount;
  });
  
  // Expenses
  let expenseQuery = db.collection('expenses');
  if (year) expenseQuery = expenseQuery.where('year', '==', year);
  if (dateFrom) expenseQuery = expenseQuery.where('date', '>=', dateFrom);
  if (dateTo) expenseQuery = expenseQuery.where('date', '<=', dateTo);
  
  const expenseSnap = await expenseQuery.get();
  
  const expenseByMonth: Record<string, number> = {};
  const expenseByCategory: Record<string, number> = {};
  let totalExpense = 0;
  
  expenseSnap.docs.forEach(doc => {
    const data = doc.data()!;
    const amount = data.amount ?? 0;
    totalExpense += amount;
    const month = data.date?.substring(0, 7) || 'unknown';
    expenseByMonth[month] = (expenseByMonth[month] || 0) + amount;
    const cat = data.category || 'غير مصنف';
    expenseByCategory[cat] = (expenseByCategory[cat] || 0) + amount;
  });
  
  // Qittat
  let qittatQuery = db.collection('qittat');
  if (year) qittatQuery = qittatQuery.where('year', '==', year);
  const qittatSnap = await qittatQuery.get();
  
  let qittatTotal = 0;
  let qittatCollected = 0;
  qittatSnap.docs.forEach(doc => {
    const data = doc.data()!;
    qittatTotal += data.total_amount ?? 0;
    const participants = data.participants || [];
    participants.forEach((p: any) => {
      qittatCollected += p.paid_amount ?? 0;
    });
  });
  
  // Marriage aids
  let marriageQuery = db.collection('marriage_aids');
  if (year) marriageQuery = marriageQuery.where('year', '==', year);
  const marriageSnap = await marriageQuery.get();
  
  let marriageApproved = 0;
  let marriageDisbursed = 0;
  marriageSnap.docs.forEach(doc => {
    const data = doc.data()!;
    marriageApproved += data.amount ?? 0;
    if (data.status === 'تم الصرف') marriageDisbursed += data.amount ?? 0;
  });
  
  // Dues summary
  let duesQuery = db.collection('dues');
  if (year) duesQuery = duesQuery.where('year', '==', year);
  const duesSnap = await duesQuery.get();
  
  let totalDue = 0, totalPaid = 0, overdue = 0;
  duesSnap.docs.forEach(doc => {
    const data = doc.data()!;
    totalDue += data.amount_halalas ?? 0;
    totalPaid += data.paid_amount_halalas ?? 0;
    overdue += data.remaining_halalas ?? 0;
  });
  
  return {
    period: { year, groupId, dateFrom, dateTo },
    summary: {
      total_income: totalIncome,
      total_expense: totalExpense,
      net: totalIncome - totalExpense,
      total_due: totalDue / 100,
      total_paid: totalPaid / 100,
      overdue: overdue / 100,
      qittat_total: qittatTotal,
      qittat_collected: qittatCollected,
      marriage_approved: marriageApproved,
      marriage_disbursed: marriageDisbursed,
    },
    income: {
      by_month: Object.entries(incomeByMonth).map(([month, amount]) => ({ month, amount })).sort((a, b) => a.month.localeCompare(b.month)),
      by_category: Object.entries(incomeByCategory).map(([category, amount]) => ({ category, amount })),
    },
    expense: {
      by_month: Object.entries(expenseByMonth).map(([month, amount]) => ({ month, amount })).sort((a, b) => a.month.localeCompare(b.month)),
      by_category: Object.entries(expenseByCategory).map(([category, amount]) => ({ category, amount })),
    },
  };
}

export async function getMemberFinancialReport(
  decoded: DecodedToken,
  memberId: string
): Promise<any> {
  if (decoded.status !== 'نشط') throw new Error('FORBIDDEN: Inactive user');
  
  // Group leaders can only see their group
  if (decoded.role === 'رئيس المجموعة') {
    const memberDoc = await getAdminDb().collection('members').doc(memberId).get();
    if (!memberDoc.exists) throw new Error('العضو غير موجود');
    if (memberDoc.data()!.group_id !== decoded.group_id) {
      throw new Error('FORBIDDEN: Member not in your group');
    }
  }
  
  const db = getAdminDb();
  
  // Get member info
  const memberDoc = await db.collection('members').doc(memberId).get();
  if (!memberDoc.exists) throw new Error('العضو غير موجود');
  const memberData = memberDoc.data()!;
  
  // Subscriptions (dues)
  const duesSnap = await db.collection('dues')
    .where('member_id', '==', memberId)
    .orderBy('year', 'desc')
    .orderBy('type')
    .orderBy('month_index')
    .get();
  
  const dues = duesSnap.docs.map(doc => {
    const data = doc.data()!;
    return {
      id: doc.id,
      year: data.year,
      type: data.type,
      month_index: data.month_index,
      amount: fromHalalas(data.amount_halalas ?? 0),
      paid: fromHalalas(data.paid_amount_halalas ?? 0),
      remaining: fromHalalas(data.remaining_halalas ?? 0),
      status: data.status,
    };
  });
  
  // Payments
  const paymentsSnap = await db.collection('payments')
    .where('member_id', '==', memberId)
    .orderBy('date', 'desc')
    .get();
  
  const payments = paymentsSnap.docs.map(doc => {
    const data = doc.data()!;
    return {
      id: doc.id,
      date: data.date,
      amount: data.amount,
      year: data.year,
      status: data.status,
      months_label: data.months_label,
    };
  });
  
  // Qittat participation
  const qittatSnap = await db.collection('qittat').get();
  const qittatParticipations: any[] = [];
  
  qittatSnap.docs.forEach(doc => {
    const data = doc.data()!;
    const participant = (data.participants || []).find((p: any) => p.member_id === memberId);
    if (participant) {
      qittatParticipations.push({
        qitta_id: doc.id,
        qitta_name: data.name,
        share: fromHalalas(participant.share_amount_halalas ?? Math.round((participant.share_amount || 0) * 100)),
        paid: fromHalalas(participant.paid_amount_halalas ?? Math.round((participant.paid_amount || 0) * 100)),
        remaining: fromHalalas((participant.share_amount_halalas ?? Math.round((participant.share_amount || 0) * 100)) - (participant.paid_amount_halalas ?? Math.round((participant.paid_amount || 0) * 100))),
        status: participant.status,
      });
    }
  });
  
  // Marriage aids
  const marriageSnap = await db.collection('marriage_aids')
    .where('member_id', '==', memberId)
    .get();
  
  const marriageAids = marriageSnap.docs.map(doc => {
    const data = doc.data()!;
    return {
      id: doc.id,
      amount: data.amount,
      due_date: data.due_date,
      status: data.status,
      disbursement_date: data.disbursement_date,
    };
  });
  
  // Summary
  let totalDues = 0, totalPaid = 0, totalOverdue = 0;
  dues.forEach(d => {
    totalDues += d.amount;
    totalPaid += d.paid;
    totalOverdue += d.remaining;
  });
  
  let totalPayments = payments.reduce((s, p) => s + p.amount, 0);
  let totalQittatShare = qittatParticipations.reduce((s, q) => s + q.share, 0);
  let totalQittatPaid = qittatParticipations.reduce((s, q) => s + q.paid, 0);
  let totalMarriageApproved = marriageAids.reduce((s, m) => s + m.amount, 0);
  let totalMarriageDisbursed = marriageAids.filter(m => m.status === 'تم الصرف').reduce((s, m) => s + m.amount, 0);
  
  return {
    member: {
      id: memberId,
      name: memberData.name,
      national_id: memberData.national_id,
      group_id: memberData.group_id,
      group_name: memberData.group_name,
      member_status: memberData.member_status,
    },
    summary: {
      total_dues: totalDues,
      total_paid: totalPaid,
      total_overdue: totalOverdue,
      total_payments: totalPayments,
      total_qittat_share: totalQittatShare,
      total_qittat_paid: totalQittatPaid,
      total_qittat_remaining: totalQittatShare - totalQittatPaid,
      marriage_approved: totalMarriageApproved,
      marriage_disbursed: totalMarriageDisbursed,
    },
    dues,
    payments,
    qittat_participations: qittatParticipations,
    marriage_aids: marriageAids,
  };
}