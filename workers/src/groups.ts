import { getAdminAuth, getAdminDb } from './firebase-admin';
import { verifyIdToken, requireFundManager, DecodedToken } from './auth';
import * as admin from 'firebase-admin';

function toGroup(docSnap: any): any {
  const data = docSnap.data();
  return {
    id: docSnap.id,
    name: data.name,
    leaderId: data.leader_id,
    leaderUserId: data.leader_user_id,
    leaderName: data.leader_name,
    description: data.description,
    createdAt: data.created_at?.toDate?.()?.toISOString().split('T')[0] ?? '',
    archived: data.archived ?? false,
    deleted: data.deleted ?? false,
  };
}

export async function listGroups(decoded: DecodedToken): Promise<any[]> {
  await requireFundManager(decoded);
  const snap = await getAdminDb()
    .collection("groups")
    .orderBy("created_at", "desc")
    .get();
  return snap.docs.map(toGroup);
}

export async function createGroup(
  decoded: DecodedToken,
  data: { name: string; leaderId: string; description: string }
) {
  await requireFundManager(decoded);

  const { name, leaderId, description } = data;
  if (!name || !leaderId) throw new Error('اسم المجموعة ورئيسها مطلوبان.');

  const leaderDoc = await getAdminDb().collection("members").doc(leaderId).get();
  if (!leaderDoc.exists) throw new Error('رئيس المجموعة المحدد غير موجود.');

  // Check for duplicate group name
  const existingName = await getAdminDb()
    .collection("groups")
    .where("name", "==", name.trim())
    .limit(1)
    .get();
  if (!existingName.empty) {
    throw new Error('اسم المجموعة مستخدم بالفعل.');
  }

  const matchingUser = await getAdminDb()
    .collection("system_users")
    .where("name", "==", leaderDoc.data()!.name)
    .where("role", "==", "رئيس المجموعة")
    .limit(1)
    .get();

  const groupId = crypto.randomUUID();
  await getAdminDb().collection("groups").doc(groupId).set({
    name: name.trim(),
    leader_id: leaderId,
    leader_user_id: matchingUser.docs[0]?.id || null,
    leader_name: leaderDoc.data()!.name,
    description: description.trim(),
    created_at: admin.firestore.FieldValue.serverTimestamp(),
    archived: false,
    deleted: false,
  });

  await getAdminDb().collection("audit_logs").add({
    action: 'group_created',
    performedByUid: decoded.uid,
    targetUserId: groupId,
    timestamp: new Date(),
    details: { name: name.trim(), leaderId },
  });

  return { success: true, group: { id: groupId, name: name.trim(), leaderId } };
}

export async function updateGroup(
  decoded: DecodedToken,
  groupId: string,
  data: Partial<{ name: string; description: string; leaderId: string }>
) {
  await requireFundManager(decoded);

  if (!groupId) throw new Error('معرف المجموعة مطلوب.');

  const groupRef = getAdminDb().collection("groups").doc(groupId);
  const groupSnap = await groupRef.get();
  if (!groupSnap.exists) throw new Error('المجموعة غير موجودة.');

  const updateFields: Record<string, any> = { updated_at: admin.firestore.FieldValue.serverTimestamp() };
  
  if (data.name !== undefined) {
    // Check for duplicate name
    const existingName = await getAdminDb()
      .collection("groups")
      .where("name", "==", data.name.trim())
      .limit(1)
      .get();
    if (!existingName.empty && existingName.docs[0].id !== groupId) {
      throw new Error('اسم المجموعة مستخدم بالفعل.');
    }
    updateFields.name = data.name.trim();
  }
  
  if (data.description !== undefined) updateFields.description = data.description.trim();
  
  if (data.leaderId !== undefined) {
    const leaderDoc = await getAdminDb().collection("members").doc(data.leaderId).get();
    if (!leaderDoc.exists) throw new Error('رئيس المجموعة المحدد غير موجود.');
    
    const matchingUser = await getAdminDb()
      .collection("system_users")
      .where("name", "==", leaderDoc.data()!.name)
      .where("role", "==", "رئيس المجموعة")
      .limit(1)
      .get();
    
    updateFields.leader_id = data.leaderId;
    updateFields.leader_user_id = matchingUser.docs[0]?.id || null;
    updateFields.leader_name = leaderDoc.data()!.name;
  }

  await groupRef.update(updateFields);

  await getAdminDb().collection("audit_logs").add({
    action: 'group_updated',
    performedByUid: decoded.uid,
    targetUserId: groupId,
    timestamp: new Date(),
    details: { changedFields: Object.keys(updateFields) },
  });

  return { success: true };
}

export async function archiveGroup(decoded: DecodedToken, groupId: string) {
  await requireFundManager(decoded);

  if (!groupId) throw new Error('معرف المجموعة مطلوب.');

  const groupRef = getAdminDb().collection("groups").doc(groupId);
  const groupSnap = await groupRef.get();
  if (!groupSnap.exists) throw new Error('المجموعة غير موجودة.');

  const groupData = groupSnap.data()!;
  if (groupData.archived === true) {
    throw new Error('المجموعة مؤرشفة بالفعل.');
  }

  // Check if group has active members
  const membersSnap = await getAdminDb()
    .collection("members")
    .where("group_id", "==", groupId)
    .where("member_status", "==", "نشط")
    .limit(1)
    .get();

  if (!membersSnap.empty) {
    throw new Error('لا يمكن أرشفة مجموعة بها أعضاء نشطون. انقل الأعضاء أولاً.');
  }

  await groupRef.update({
    archived: true,
    archived_at: admin.firestore.FieldValue.serverTimestamp(),
    archived_by: decoded.uid,
  });

  await getAdminDb().collection("audit_logs").add({
    action: 'group_archived',
    performedByUid: decoded.uid,
    targetUserId: groupId,
    timestamp: new Date(),
    details: { groupName: groupData.name },
  });

  return { success: true, message: 'تم أرشفة المجموعة بنجاح.' };
}

export async function restoreGroup(decoded: DecodedToken, groupId: string) {
  await requireFundManager(decoded);

  if (!groupId) throw new Error('معرف المجموعة مطلوب.');

  const groupRef = getAdminDb().collection("groups").doc(groupId);
  const groupSnap = await groupRef.get();
  if (!groupSnap.exists) throw new Error('المجموعة غير موجودة.');

  const groupData = groupSnap.data()!;
  if (groupData.archived !== true) {
    throw new Error('المجموعة غير مؤرشفة.');
  }

  await groupRef.update({
    archived: false,
    archived_at: admin.firestore.FieldValue.delete(),
    archived_by: admin.firestore.FieldValue.delete(),
  });

  await getAdminDb().collection("audit_logs").add({
    action: 'group_restored',
    performedByUid: decoded.uid,
    targetUserId: groupId,
    timestamp: new Date(),
    details: { groupName: groupData.name },
  });

  return { success: true, message: 'تم استعادة المجموعة بنجاح.' };
}

export async function deleteGroup(decoded: DecodedToken, groupId: string) {
  await requireFundManager(decoded);

  if (!groupId) throw new Error('معرف المجموعة مطلوب.');

  const groupRef = getAdminDb().collection("groups").doc(groupId);
  const groupSnap = await groupRef.get();
  if (!groupSnap.exists) throw new Error('المجموعة غير موجودة.');

  const groupData = groupSnap.data()!;

  // Check if group has any members
  const membersSnap = await getAdminDb()
    .collection("members")
    .where("group_id", "==", groupId)
    .limit(1)
    .get();

  if (!membersSnap.empty) {
    throw new Error('لا يمكن حذف مجموعة بها أعضاء. أرشف المجموعة بدلاً من الحذف.');
  }

  // Check for related financial data
  const [paymentsSnap, duesSnap] = await Promise.all([
    getAdminDb().collection("payments").where("group_id", "==", groupId).limit(1).get(),
    getAdminDb().collection("dues").where("group_id", "==", groupId).limit(1).get(),
  ]);

  if (!paymentsSnap.empty || !duesSnap.empty) {
    throw new Error('لا يمكن حذف مجموعة لها سجلات مالية. استخدم الأرشفة بدلاً من الحذف.');
  }

  // Soft delete - mark as deleted instead of hard delete
  await groupRef.update({
    deleted: true,
    deleted_at: admin.firestore.FieldValue.serverTimestamp(),
    deleted_by: decoded.uid,
    name: `[محذوفة] ${groupData.name}`,
  });

  await getAdminDb().collection("audit_logs").add({
    action: 'group_deleted',
    performedByUid: decoded.uid,
    targetUserId: groupId,
    timestamp: new Date(),
    details: { groupName: groupData.name },
  });

  return { success: true, message: 'تم تعطيل المجموعة (حذف ناعم).' };
}

export async function changeGroupLeader(
  decoded: DecodedToken,
  groupId: string,
  newLeaderId: string,
  newLeaderUserId?: string
) {
  await requireFundManager(decoded);

  if (!groupId || !newLeaderId) throw new Error('معرف المجموعة ورئيسها مطلوبان.');

  const leaderDoc = await getAdminDb().collection("members").doc(newLeaderId).get();
  if (!leaderDoc.exists) throw new Error('العضو المحدد غير موجود.');

  const groupRef = getAdminDb().collection("groups").doc(groupId);
  const groupSnap = await groupRef.get();
  if (!groupSnap.exists) throw new Error('المجموعة غير موجودة.');

  let matchedUserId: string | null = null;
  
  if (newLeaderUserId) {
    const userDoc = await getAdminDb().collection("system_users").doc(newLeaderUserId).get();
    if (userDoc.exists) matchedUserId = userDoc.id;
  } else {
    const querySnap = await getAdminDb()
      .collection("system_users")
      .where("name", "==", leaderDoc.data()!.name)
      .where("role", "==", "رئيس المجموعة")
      .limit(1)
      .get();
    if (!querySnap.empty) matchedUserId = querySnap.docs[0].id;
  }

  const newLeaderName = leaderDoc.data()!.name;
  const previousLeaderUserId = groupSnap.data()?.leader_user_id;

  await groupRef.update({
    leader_id: newLeaderId,
    leader_user_id: matchedUserId,
    leader_name: newLeaderName,
  });

  // Update the new leader's system_users record if they have one
  if (matchedUserId) {
    await getAdminDb().collection("system_users").doc(matchedUserId).update({
      group_id: groupId,
      group_name: groupSnap.data()?.name,
      updated_at: admin.firestore.FieldValue.serverTimestamp(),
    });
  }

  // Clear previous leader's group if they were linked
  if (previousLeaderUserId && previousLeaderUserId !== matchedUserId) {
    await getAdminDb().collection("system_users").doc(previousLeaderUserId).update({
      group_id: null,
      group_name: "",
      updated_at: admin.firestore.FieldValue.serverTimestamp(),
    });
  }

  await getAdminDb().collection("audit_logs").add({
    action: 'group_leader_changed',
    performedByUid: decoded.uid,
    targetUserId: groupId,
    timestamp: new Date(),
    details: { newLeaderId, newLeaderName },
  });

  return { success: true };
}

export async function assignMemberToGroup(
  decoded: DecodedToken,
  memberId: string,
  groupId: string
) {
  await requireFundManager(decoded);

  if (!memberId || !groupId) throw new Error('معرف العضو والمجموعة مطلوبان.');

  const memberRef = getAdminDb().collection("members").doc(memberId);
  const memberSnap = await memberRef.get();
  if (!memberSnap.exists) throw new Error('العضو غير موجود.');

  const groupRef = getAdminDb().collection("groups").doc(groupId);
  const groupSnap = await groupRef.get();
  if (!groupSnap.exists) throw new Error('المجموعة غير موجودة.');

  const groupData = groupSnap.data()!;
  if (groupData.archived === true || groupData.deleted === true) {
    throw new Error('لا يمكن إضافة أعضاء لمجموعة مؤرشفة أو محذوفة.');
  }

  const memberData = memberSnap.data()!;
  const previousGroupId = memberData.group_id;
  const previousGroupName = memberData.group_name;

  const now = admin.firestore.Timestamp.now();

  await getAdminDb().runTransaction(async (transaction) => {
    transaction.update(memberRef, {
      group_id: groupId,
      group_name: groupData.name,
      updated_at: now,
    });

    transaction.update(getAdminDb().collection("member_directory").doc(memberId), {
      group_id: groupId,
      group_name: groupData.name,
      updated_at: now,
    });
  });

  if (previousGroupId && previousGroupId !== groupId) {
    await getAdminDb().collection("audit_logs").add({
      action: 'member_moved_between_groups',
      performedByUid: decoded.uid,
      targetUserId: memberId,
      timestamp: new Date(),
      details: {
        memberName: memberData.name,
        fromGroupId: previousGroupId,
        fromGroupName: previousGroupName,
        toGroupId: groupId,
        toGroupName: groupData.name,
      },
    });
  } else {
    await getAdminDb().collection("audit_logs").add({
      action: 'member_assigned_to_group',
      performedByUid: decoded.uid,
      targetUserId: memberId,
      timestamp: new Date(),
      details: { memberName: memberData.name, groupId, groupName: groupData.name },
    });
  }

  return { success: true, message: 'تم تعيين العضو للمجموعة بنجاح.' };
}

export async function removeMemberFromGroup(decoded: DecodedToken, memberId: string) {
  await requireFundManager(decoded);

  if (!memberId) throw new Error('معرف العضو مطلوب.');

  const memberRef = getAdminDb().collection("members").doc(memberId);
  const memberSnap = await memberRef.get();
  if (!memberSnap.exists) throw new Error('العضو غير موجود.');

  const memberData = memberSnap.data()!;
  const previousGroupId = memberData.group_id;
  const previousGroupName = memberData.group_name;

  const now = admin.firestore.Timestamp.now();

  await getAdminDb().runTransaction(async (transaction) => {
    transaction.update(memberRef, {
      group_id: null,
      group_name: "",
      updated_at: now,
    });

    transaction.update(getAdminDb().collection("member_directory").doc(memberId), {
      group_id: null,
      group_name: "",
      updated_at: now,
    });
  });

  await getAdminDb().collection("audit_logs").add({
    action: 'member_removed_from_group',
    performedByUid: decoded.uid,
    targetUserId: memberId,
    timestamp: new Date(),
    details: {
      memberName: memberData.name,
      fromGroupId: previousGroupId,
      fromGroupName: previousGroupName,
    },
  });

  return { success: true, message: 'تم إزالة العضو من المجموعة بنجاح.' };
}

export async function batchMoveMembers(
  decoded: DecodedToken,
  memberIds: string[],
  targetGroupId: string
) {
  await requireFundManager(decoded);

  if (!memberIds || memberIds.length === 0 || !targetGroupId) {
    throw new Error('قائمة الأعضاء والمجموعة المستهدفة مطلوبة.');
  }

  const targetGroupRef = getAdminDb().collection("groups").doc(targetGroupId);
  const targetGroupSnap = await targetGroupRef.get();
  if (!targetGroupSnap.exists) throw new Error('المجموعة المستهدفة غير موجودة.');

  const targetGroupData = targetGroupSnap.data()!;
  if (targetGroupData.archived === true || targetGroupData.deleted === true) {
    throw new Error('لا يمكن نقل أعضاء لمجموعة مؤرشفة أو محذوفة.');
  }

  const batch = getAdminDb().batch();
  const now = admin.firestore.Timestamp.now();
  let movedCount = 0;

  for (const memberId of memberIds) {
    const memberRef = getAdminDb().collection("members").doc(memberId);
    const memberSnap = await memberRef.get();
    if (!memberSnap.exists) continue;

    const memberData = memberSnap.data()!;
    if (memberData.group_id === targetGroupId) continue; // Already in target group

    batch.update(memberRef, {
      group_id: targetGroupId,
      group_name: targetGroupData.name,
      updated_at: now,
    });

    batch.update(getAdminDb().collection("member_directory").doc(memberId), {
      group_id: targetGroupId,
      group_name: targetGroupData.name,
      updated_at: now,
    });

    movedCount++;
  }

  if (movedCount > 0) {
    await batch.commit();
    await getAdminDb().collection("audit_logs").add({
      action: 'batch_members_moved',
      performedByUid: decoded.uid,
      targetUserId: targetGroupId,
      timestamp: new Date(),
      details: {
        memberCount: movedCount,
        targetGroupId,
        targetGroupName: targetGroupData.name,
      },
    });
  }

  return { success: true, movedCount, message: `تم نقل ${movedCount} عضو بنجاح.` };
}