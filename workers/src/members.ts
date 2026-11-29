import { getAdminDb } from './firebase-admin';
import { verifyIdToken, requireFundManager, DecodedToken } from './auth';
import * as admin from 'firebase-admin';

function toHalalas(sar: number): number {
  const n = Number(sar);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100);
}

export interface ImportMemberData {
  name: string;
  nationalId: string;
  birthDate: string;
  groupId: string;
  groupName: string;
  memberStatus: 'نشط' | 'موقوف';
  joinDate: string;
}

export interface ImportMembersResult {
  imported: number;
  skipped: number;
  errors: string[];
  details: string[];
}

export async function importMembers(
  decoded: DecodedToken,
  membersData: ImportMemberData[]
): Promise<ImportMembersResult> {
  await requireFundManager(decoded);

  const result: ImportMembersResult = { imported: 0, skipped: 0, errors: [], details: [] };
  const db = getAdminDb();
  const membersRef = db.collection('members');
  
  // Get existing members to check for duplicates
  const existingSnap = await membersRef.get();
  const existingByNationalId = new Map<string, string>();
  const existingByNameGroup = new Map<string, string>();
  
  existingSnap.docs.forEach(doc => {
    const data = doc.data();
    if (data.national_id) {
      existingByNationalId.set(data.national_id, doc.id);
    }
    existingByNameGroup.set(`${data.name}|${data.group_id}`, doc.id);
  });

  // Get current serial counter
  const counterRef = db.collection('counters').doc('members_serial');
  const counterSnap = await counterRef.get();
  let nextSerial = (counterSnap.exists ? counterSnap.data().value : 0) + 1;

  const batch = db.batch();
  const now = admin.firestore.FieldValue.serverTimestamp();

  // Track duplicates within this import
  const seenInBatch = new Map<string, number>();
  const seenNameGroupsInBatch = new Map<string, number>();

  for (let i = 0; i < membersData.length; i++) {
    const memberData = membersData[i];
    const rowNumber = i + 1;

    // Check for duplicates in database
    const nationalIdKey = memberData.nationalId.trim();
    const nameGroupKey = `${memberData.name.trim()}|${memberData.groupId}`;

    if (nationalIdKey && existingByNationalId.has(nationalIdKey)) {
      result.skipped++;
      result.details.push(`مكرر (رقم الهوية): ${memberData.name} - ${nationalIdKey}`);
      continue;
    }
    if (existingByNameGroup.has(nameGroupKey)) {
      result.skipped++;
      result.details.push(`مكرر (الاسم+المجموعة): ${memberData.name} - ${memberData.groupName}`);
      continue;
    }

    // Check for duplicates within this batch
    if (seenInBatch.has(nationalIdKey)) {
      result.skipped++;
      result.details.push(`مكرر في الملف (رقم الهوية): ${memberData.name} - ${nationalIdKey}`);
      continue;
    }
    if (seenNameGroupsInBatch.has(nameGroupKey)) {
      result.skipped++;
      result.details.push(`مكرر في الملف (الاسم+المجموعة): ${memberData.name} - ${memberData.groupName}`);
      continue;
    }

    const id = crypto.randomUUID();
    const memberDoc = membersRef.doc(id);
    
    batch.set(memberDoc, {
      serial: nextSerial,
      name: memberData.name.trim(),
      national_id: nationalIdKey,
      birth_date: memberData.birthDate.trim(),
      group_id: memberData.groupId,
      group_name: memberData.groupName,
      join_date: memberData.joinDate,
      member_status: memberData.memberStatus,
      subscription_status: 'متأخر',
      phone: '',
      created_at: now,
    });

    // Also update member directory
    const dirRef = db.collection('member_directory').doc(id);
    batch.set(dirRef, {
      name: memberData.name.trim(),
      group_id: memberData.groupId,
      group_name: memberData.groupName,
      member_status: memberData.memberStatus,
      updated_at: now,
    });

    seenInBatch.set(nationalIdKey, rowNumber);
    seenNameGroupsInBatch.set(nameGroupKey, rowNumber);
    existingByNationalId.set(nationalIdKey, id);
    existingByNameGroup.set(nameGroupKey, id);
    result.imported++;
    result.details.push(`تم الاستيراد: ${memberData.name} (الرقم التسلسلي: ${nextSerial})`);
    nextSerial++;
  }

  if (result.imported > 0) {
    // Update counter in batch
    batch.set(counterRef, { value: nextSerial - 1 }, { merge: true });
    await batch.commit();
  }

  return result;
}

export async function createMember(
  decoded: DecodedToken,
  data: {
    name: string;
    nationalId: string;
    birthDate: string;
    groupId: string;
  }
): Promise<{ success: boolean; memberId?: string; message: string }> {
  await requireFundManager(decoded);

  const { name, nationalId, birthDate, groupId } = data;

  if (!name || !nationalId || !birthDate || !groupId) {
    throw new Error('جميع الحقول مطلوبة');
  }

  const db = getAdminDb();
  
  // Check for duplicates
  const existingByNationalId = await db.collection('members').where('national_id', '==', nationalId.trim()).limit(1).get();
  if (!existingByNationalId.empty) {
    throw new Error('رقم الهوية موجود مسبقاً');
  }

  const existingByNameGroup = await db.collection('members')
    .where('name', '==', name.trim())
    .where('group_id', '==', groupId)
    .limit(1)
    .get();
  if (!existingByNameGroup.empty) {
    throw new Error('عضو بنفس الاسم في هذه المجموعة موجود مسبقاً');
  }

  // Get group name
  const groupDoc = await db.collection('groups').doc(groupId).get();
  if (!groupDoc.exists) {
    throw new Error('المجموعة غير موجودة');
  }
  const groupName = groupDoc.data()?.name || '';

  // Get next serial
  const counterRef = db.collection('counters').doc('members_serial');
  const counterSnap = await counterRef.get();
  const nextSerial = (counterSnap.exists ? counterSnap.data().value : 0) + 1;

  const id = crypto.randomUUID();
  const now = admin.firestore.FieldValue.serverTimestamp();

  await db.runTransaction(async (transaction) => {
    transaction.set(db.collection('members').doc(id), {
      serial: nextSerial,
      name: name.trim(),
      national_id: nationalId.trim(),
      birth_date: birthDate,
      group_id: groupId,
      group_name: groupName,
      join_date: new Date().toISOString().split('T')[0],
      member_status: 'نشط',
      subscription_status: 'متأخر',
      phone: '',
      created_at: now,
    });

    transaction.set(db.collection('member_directory').doc(id), {
      name: name.trim(),
      group_id: groupId,
      group_name: groupName,
      member_status: 'نشط',
      updated_at: now,
    });

    transaction.set(counterRef, { value: nextSerial }, { merge: true });
  });

  return { success: true, memberId: id, message: 'تم إضافة العضو بنجاح' };
}