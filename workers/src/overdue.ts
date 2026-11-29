import { getAdminDb } from './firebase-admin';
import { verifyIdToken, DecodedToken } from './auth';

function fromHalalas(halalas: number): number {
  if (!Number.isFinite(halalas)) return 0;
  return Math.round(halalas) / 100;
}

export async function getOverdueDues(
  decoded: DecodedToken,
  filters?: { year?: number; groupId?: string; memberId?: string; type?: string; status?: string }
): Promise<any[]> {
  if (decoded.status !== 'نشط') throw new Error('FORBIDDEN: Inactive user');
  
  let query: any = getAdminDb().collection('dues')
    .where('status', 'in', ['unpaid', 'partial', 'overdue'])
    .orderBy('status')
    .orderBy('year', 'desc')
    .orderBy('member_id');
  
  if (filters?.year) query = query.where('year', '==', filters.year);
  if (filters?.type) query = query.where('type', '==', filters.type);
  if (filters?.status) query = query.where('status', '==', filters.status);
  if (filters?.memberId) query = query.where('member_id', '==', filters.memberId);
  
  // Group leaders see only their group
  if (decoded.role === 'رئيس المجموعة') {
    if (filters?.groupId && filters.groupId !== decoded.group_id) {
      throw new Error('FORBIDDEN: Not your group');
    }
    query = query.where('group_id', '==', decoded.group_id);
  } else if (filters?.groupId) {
    query = query.where('group_id', '==', filters.groupId);
  }
  
  const snap = await query.limit(500).get();
  
  return snap.docs.map(doc => {
    const data = doc.data()!;
    return {
      id: doc.id,
      member_id: data.member_id,
      member_name: data.member_name,
      group_id: data.group_id,
      group_name: data.group_name,
      year: data.year,
      type: data.type,
      month_index: data.month_index,
      amount_halalas: data.amount_halalas ?? 0,
      paid_amount_halalas: data.paid_amount_halalas ?? 0,
      remaining_halalas: data.remaining_halalas ?? 0,
      status: data.status,
      amount: fromHalalas(data.amount_halalas ?? 0),
      paid_amount: fromHalalas(data.paid_amount_halalas ?? 0),
      remaining: fromHalalas(data.remaining_halalas ?? 0),
    };
  });
}

export async function getOverdueSummary(decoded: DecodedToken, year?: number): Promise<any> {
  if (decoded.status !== 'نشط') throw new Error('FORBIDDEN: Inactive user');
  
  let query: any = getAdminDb().collection('dues')
    .where('status', 'in', ['unpaid', 'partial', 'overdue']);
  
  if (year) query = query.where('year', '==', year);
  
  // Group leaders see only their group
  if (decoded.role === 'رئيس المجموعة') {
    query = query.where('group_id', '==', decoded.group_id);
  }
  
  const snap = await query.get();
  
  let totalOverdue = 0;
  let unpaidCount = 0;
  let partialCount = 0;
  let overdueCount = 0;
  const byGroup: Record<string, { amount: number; count: number }> = {};
  const byMember: Record<string, { name: string; amount: number; group: string }> = {};
  
  for (const doc of snap.docs) {
    const data = doc.data()!;
    const remaining = data.remaining_halalas ?? 0;
    if (remaining <= 0) continue;
    
    totalOverdue += remaining;
    const status = data.status;
    if (status === 'unpaid') unpaidCount++;
    else if (status === 'partial') partialCount++;
    else if (status === 'overdue') overdueCount++;
    
    const groupId = data.group_id || 'unknown';
    const groupName = data.group_name || 'غير محدد';
    if (!byGroup[groupId]) byGroup[groupId] = { amount: 0, count: 0, groupName };
    byGroup[groupId].amount += remaining;
    byGroup[groupId].count++;
    
    const memberId = data.member_id;
    const memberName = data.member_name || 'غير معروف';
    if (!byMember[memberId]) byMember[memberId] = { name: memberName, amount: 0, group: groupName };
    byMember[memberId].amount += remaining;
  }
  
  return {
    totalOverdue: totalOverdue / 100,
    totalOverdueHalalas: totalOverdue,
    unpaidCount,
    partialCount,
    overdueCount,
    totalMembersWithOverdue: Object.keys(byMember).length,
    byGroup: Object.entries(byGroup).map(([id, data]) => ({
      groupId: id,
      groupName: data.groupName,
      amount: data.amount / 100,
      amountHalalas: data.amount,
      count: data.count,
    })),
    byMember: Object.entries(byMember).map(([id, data]) => ({
      memberId: id,
      memberName: data.name,
      group: data.group,
      amount: data.amount / 100,
      amountHalalas: data.amount,
    })).sort((a, b) => b.amountHalalas - a.amountHalalas),
  };
}

export async function getMemberOverdueDetails(
  decoded: DecodedToken,
  memberId: string,
  year?: number
): Promise<any> {
  if (decoded.status !== 'نشط') throw new Error('FORBIDDEN: Inactive user');
  
  // Get member info
  const memberDoc = await getAdminDb().collection('members').doc(memberId).get();
  if (!memberDoc.exists) throw new Error('العضو غير موجود');
  
  const memberData = memberDoc.data()!;
  
  // Group leader can only see their group
  if (decoded.role === 'رئيس المجموعة' && memberData.group_id !== decoded.group_id) {
    throw new Error('FORBIDDEN: Member not in your group');
  }
  
  let query: any = getAdminDb().collection('dues')
    .where('member_id', '==', memberId)
    .where('status', 'in', ['unpaid', 'partial', 'overdue'])
    .orderBy('year', 'desc')
    .orderBy('type')
    .orderBy('month_index');
  
  if (year) query = query.where('year', '==', year);
  
  const snap = await query.get();
  
  const dues = snap.docs.map(doc => {
    const data = doc.data()!;
    return {
      id: doc.id,
      year: data.year,
      type: data.type,
      month_index: data.month_index,
      amount: fromHalalas(data.amount_halalas ?? 0),
      paid_amount: fromHalalas(data.paid_amount_halalas ?? 0),
      remaining: fromHalalas(data.remaining_halalas ?? 0),
      status: data.status,
    };
  });
  
  const totalOverdue = dues.reduce((sum, d) => sum + d.remaining, 0);
  const byYear: Record<number, { total: number; count: number }> = {};
  
  for (const d of dues) {
    if (!byYear[d.year]) byYear[d.year] = { total: 0, count: 0 };
    byYear[d.year].total += d.remaining;
    byYear[d.year].count++;
  }
  
  return {
    memberId,
    memberName: memberData.name,
    groupId: memberData.group_id,
    groupName: memberData.group_name,
    nationalId: memberData.national_id,
    totalOverdue,
    dues,
    byYear: Object.entries(byYear).map(([year, data]) => ({
      year: Number(year),
      total: data.total,
      count: data.count,
    })),
  };
}