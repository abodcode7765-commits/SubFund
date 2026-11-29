import { getAdminAuth, getAdminDb } from './firebase-admin';
import { verifyIdToken, requireFundManager, DecodedToken } from './auth';

const VALID_PERMISSIONS = [
  "dashboard", "members", "groups", "subscriptions", "payments",
  "overdue", "qittat", "marriage-aid", "expenses", "reports",
  "users", "settings"
];

const VALID_ROLES = ["مدير الصندوق", "رئيس المجموعة", "مسؤول القطات"];

function validatePermissions(perms: string[]): string[] {
  return perms.filter(p => VALID_PERMISSIONS.includes(p));
}

export async function createUser(
  decoded: DecodedToken,
  data: {
    name: string;
    username: string;
    password: string;
    role: string;
    groupId?: string | null;
    groupName: string;
    permissions: string[];
    status: string;
  }
) {
  await requireFundManager(decoded);

  // Validation
  if (!data.name || !data.username || !data.password || !data.role) {
    throw new Error('جميع الحقول مطلوبة');
  }
  if (data.password.length < 8) throw new Error('كلمة المرور 8 أحرف على الأقل');
  if (!VALID_ROLES.includes(data.role)) throw new Error('دور غير صالح');
  if (data.role !== 'مدير الصندوق' && !data.groupId) {
    throw new Error('معرف المجموعة مطلوب لهذا الدور');
  }

  const validatedPermissions = validatePermissions(data.permissions || []);

  // Check username uniqueness
  const email = `${data.username.trim().toLowerCase()}@supervision-fund.local`;
  try {
    await getAdminAuth().getUserByEmail(email);
    throw new Error('اسم المستخدم مستخدم مسبقاً');
  } catch (e: any) {
    if (e.code !== 'auth/user-not-found') throw e;
  }

  // Qitta exclusivity
  if (validatedPermissions.includes('qittat') || data.role === 'مسؤول القطات') {
    const existing = await getAdminDb()
      .collection('system_users')
      .where('status', '==', 'نشط')
      .get();
    const otherQitta = existing.docs.find(d => {
      const u = d.data();
      return (u.permissions || []).includes('qittat') || u.role === 'مسؤول القطات';
    });
    if (otherQitta) {
      const prevPerms = (otherQitta.data().permissions || []).filter((p: string) => p !== 'qittat');
      await getAdminDb().collection('system_users').doc(otherQitta.id).update({
        permissions: prevPerms.length > 0 ? prevPerms : ['dashboard'],
        updated_at: new Date(),
      });
    }
  }

  // Create Firebase Auth user
  const userRecord = await getAdminAuth().createUser({
    email,
    password: data.password,
    displayName: data.name,
    disabled: data.status === 'معطل',
    emailVerified: true,
  });

  // Create Firestore document
  const userData = {
    name: data.name.trim(),
    username: data.username.trim().toLowerCase(),
    role: data.role,
    group_id: data.role === 'مدير الصندوق' ? null : data.groupId || null,
    group_name: data.groupName,
    permissions: validatedPermissions,
    status: data.status,
    created_at: new Date(),
    firebase_uid: userRecord.uid,
  };

  await getAdminDb().collection('system_users').doc(userRecord.uid).set(userData);

  // Set Custom Claims
  await getAdminAuth().setCustomUserClaims(userRecord.uid, {
    role: userData.role,
    group_id: userData.group_id,
    permissions: userData.permissions,
    status: userData.status,
  });

  // Audit log
  await getAdminDb().collection('audit_logs').add({
    action: 'user_created',
    performedByUid: decoded.uid,
    targetUserId: userRecord.uid,
    timestamp: new Date(),
    details: { username: data.username, role: data.role, groupId: data.groupId },
  });

  return { success: true, userId: userRecord.uid, message: 'تم إنشاء المستخدم بنجاح' };
}

export async function updateUser(
  decoded: DecodedToken,
  userId: string,
  data: Partial<{
    name: string;
    username: string;
    password: string;
    role: string;
    groupId: string | null;
    groupName: string;
    permissions: string[];
    status: string;
  }>
) {
  await requireFundManager(decoded);
  if (decoded.uid === userId && (data.role || data.permissions || data.status)) {
    throw new Error('لا يمكنك تعديل دورك أو صلاحياتك بنفسك');
  }

  const userRef = getAdminDb().collection('system_users').doc(userId);
  const snap = await userRef.get();
  if (!snap.exists) throw new Error('المستخدم غير موجود');

  const current = snap.data()!;
  const updates: Record<string, any> = { updated_at: new Date() };

  if (data.name) updates.name = data.name.trim();
  if (data.username) {
    const newUsername = data.username.trim().toLowerCase();
    if (newUsername !== current.username) {
      const exists = await getAdminDb()
        .collection('system_users')
        .where('username', '==', newUsername)
        .limit(1)
        .get();
      if (!exists.empty) throw new Error('اسم المستخدم مستخدم');
      updates.username = newUsername;
      await getAdminAuth().updateUser(userId, { email: `${newUsername}@supervision-fund.local` });
    }
  }
  if (data.role) {
    if (!VALID_ROLES.includes(data.role)) throw new Error('دور غير صالح');
    updates.role = data.role;
  }
  if (data.groupId !== undefined) {
    const targetRole = data.role ?? current.role;
    if (targetRole !== 'مدير الصندوق') {
      if (!data.groupId) throw new Error('مجموعة مطلوبة');
    }
    updates.group_id = targetRole === 'مدير الصندوق' ? null : data.groupId;
  }
  if (data.groupName) updates.group_name = data.groupName;
  if (data.permissions) updates.permissions = validatePermissions(data.permissions);
  if (data.status) updates.status = data.status;
  if (data.password) {
    if (data.password.length < 8) throw new Error('كلمة المرور 8 أحرف على الأقل');
    await getAdminAuth().updateUser(userId, { password: data.password });
  }

  // Qitta exclusivity
  if (updates.permissions || updates.role) {
    const targetRole = updates.role ?? current.role;
    const targetPerms = updates.permissions ?? current.permissions;
    if (targetPerms.includes('qittat') || targetRole === 'مسؤول القطات') {
      const existing = await getAdminDb()
        .collection('system_users')
        .where('status', '==', 'نشط')
        .get();
      const other = existing.docs.find(d => d.id !== userId && (
        (d.data().permissions || []).includes('qittat') || d.data().role === 'مسؤول القطات'
      ));
      if (other) {
        const prev = (other.data().permissions || []).filter((p: string) => p !== 'qittat');
        await getAdminDb().collection('system_users').doc(other.id).update({
          permissions: prev.length > 0 ? prev : ['dashboard'],
          updated_at: new Date(),
        });
      }
    }
  }

  await userRef.update(updates);

  // Revoke tokens + update claims if critical fields changed
  if (updates.role || updates.permissions || updates.status) {
    await getAdminAuth().revokeRefreshTokens(userId);
    await getAdminAuth().setCustomUserClaims(userId, {
      role: updates.role ?? current.role,
      group_id: updates.group_id ?? current.group_id,
      permissions: updates.permissions ?? current.permissions,
      status: updates.status ?? current.status,
    });
  }

  await getAdminDb().collection('audit_logs').add({
    action: 'user_updated',
    performedByUid: decoded.uid,
    targetUserId: userId,
    timestamp: new Date(),
    details: { changedFields: Object.keys(updates), username: updates.username ?? current.username },
  });

  return { success: true, message: 'تم التحديث بنجاح' };
}

export async function disableUser(decoded: DecodedToken, userId: string) {
  await requireFundManager(decoded);
  if (decoded.uid === userId) throw new Error('لا يمكنك تعطيل نفسك');

  const snap = await getAdminDb().collection('system_users').doc(userId).get();
  if (!snap.exists) throw new Error('المستخدم غير موجود');

  await getAdminDb().collection('system_users').doc(userId).update({
    status: 'معطل',
    updated_at: new Date(),
  });
  await getAdminAuth().updateUser(userId, { disabled: true });
  await getAdminAuth().revokeRefreshTokens(userId);

  await getAdminDb().collection('audit_logs').add({
    action: 'user_disabled',
    performedByUid: decoded.uid,
    targetUserId: userId,
    timestamp: new Date(),
    details: { previousStatus: snap.data()!.status },
  });

  return { success: true, message: 'تم تعطيل المستخدم' };
}

export async function listUsers() {
  const snap = await getAdminDb()
    .collection('system_users')
    .orderBy('created_at', 'desc')
    .get();

  return snap.docs.map(d => ({
    id: d.id,
    ...d.data(),
    created_at: d.data().created_at?.toDate?.()?.toISOString?.() ?? '',
  }));
}