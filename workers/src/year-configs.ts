import { getAdminDb } from './firebase-admin';
import { verifyIdToken, requireFundManager, DecodedToken } from './auth';
import * as admin from 'firebase-admin';

function toYearConfig(docSnap: any): any {
  const data = docSnap.data();
  return {
    id: docSnap.id,
    year: data.year,
    foundingFee: data.foundingFee,
    monthlyFee: data.monthlyFee,
    monthsCount: data.monthsCount,
    createdAt: data.created_at?.toDate?.()?.toISOString().split('T')[0] ?? '',
    updatedAt: data.updated_at?.toDate?.()?.toISOString().split('T')[0] ?? '',
  };
}

export async function listYearConfigs(decoded: DecodedToken): Promise<any[]> {
  // Allow all authenticated active users to read
  if (decoded.status !== 'نشط') throw new Error('FORBIDDEN: Inactive user');
  
  const snap = await getAdminDb()
    .collection('year_configs')
    .orderBy('year', 'desc')
    .get();
  return snap.docs.map(toYearConfig);
}

export async function getYearConfig(decoded: DecodedToken, year: number): Promise<any | null> {
  if (decoded.status !== 'نشط') throw new Error('FORBIDDEN: Inactive user');
  
  const doc = await getAdminDb().collection('year_configs').doc(String(year)).get();
  if (!doc.exists) return null;
  return toYearConfig(doc);
}

export async function createYearConfig(
  decoded: DecodedToken,
  data: { year: number; foundingFee: number; monthlyFee: number; monthsCount: number }
) {
  await requireFundManager(decoded);
  
  const { year, foundingFee, monthlyFee, monthsCount } = data;
  
  if (!year || !foundingFee || !monthlyFee || !monthsCount) {
    throw new Error('جميع الحقول مطلوبة');
  }
  if (foundingFee < 0 || monthlyFee < 0 || monthsCount <= 0) {
    throw new Error('قيم غير صحيحة');
  }
  
  const yearRef = getAdminDb().collection('year_configs').doc(String(year));
  const existing = await yearRef.get();
  if (existing.exists) {
    throw new Error('إعدادات هذه السنة موجودة بالفعل');
  }
  
  await yearRef.set({
    year,
    foundingFee,
    monthlyFee,
    monthsCount,
    created_at: admin.firestore.FieldValue.serverTimestamp(),
    updated_at: admin.firestore.FieldValue.serverTimestamp(),
  });
  
  await getAdminDb().collection('audit_logs').add({
    action: 'year_config_created',
    performedByUid: decoded.uid,
    targetUserId: String(year),
    timestamp: new Date(),
    details: { year, foundingFee, monthlyFee, monthsCount },
  });
  
  return { success: true, message: `تم إنشاء إعدادات السنة ${year} بنجاح` };
}

export async function updateYearConfig(
  decoded: DecodedToken,
  year: number,
  data: Partial<{ foundingFee: number; monthlyFee: number; monthsCount: number }>
) {
  await requireFundManager(decoded);
  
  const yearRef = getAdminDb().collection('year_configs').doc(String(year));
  const existing = await yearRef.get();
  if (!existing.exists) throw new Error('إعدادات السنة غير موجودة');
  
  const updates: Record<string, any> = { updated_at: admin.firestore.FieldValue.serverTimestamp() };
  
  if (data.foundingFee !== undefined) {
    if (data.foundingFee < 0) throw new Error('رسوم التأسيس لا يمكن أن تكون سالبة');
    updates.foundingFee = data.foundingFee;
  }
  if (data.monthlyFee !== undefined) {
    if (data.monthlyFee < 0) throw new Error('الاشتراك الشهري لا يمكن أن يكون سالب');
    updates.monthlyFee = data.monthlyFee;
  }
  if (data.monthsCount !== undefined) {
    if (data.monthsCount <= 0) throw new Error('عدد الأشهر يجب أن يكون أكبر من صفر');
    updates.monthsCount = data.monthsCount;
  }
  
  await yearRef.update(updates);
  
  await getAdminDb().collection('audit_logs').add({
    action: 'year_config_updated',
    performedByUid: decoded.uid,
    targetUserId: String(year),
    timestamp: new Date(),
    details: { changedFields: Object.keys(updates) },
  });
  
  return { success: true, message: 'تم تحديث إعدادات السنة بنجاح' };
}

export async function deleteYearConfig(decoded: DecodedToken, year: number) {
  await requireFundManager(decoded);
  
  const yearRef = getAdminDb().collection('year_configs').doc(String(year));
  const existing = await yearRef.get();
  if (!existing.exists) throw new Error('إعدادات السنة غير موجودة');
  
  // Check if dues exist for this year
  const duesSnap = await getAdminDb().collection('dues').where('year', '==', year).limit(1).get();
  if (!duesSnap.empty) {
    throw new Error('لا يمكن حذف سنة لها مستحقات. أرشف المستحقات أولاً.');
  }
  
  await yearRef.delete();
  
  await getAdminDb().collection('audit_logs').add({
    action: 'year_config_deleted',
    performedByUid: decoded.uid,
    targetUserId: String(year),
    timestamp: new Date(),
    details: { year },
  });
  
  return { success: true, message: 'تم حذف إعدادات السنة بنجاح' };
}