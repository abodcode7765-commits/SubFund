"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.initializeUserPasswords = exports.listUsers = exports.getReportData = exports.listDues = exports.createDuesForYear = exports.disburseMarriageAidWithCashTransaction = exports.createMarriageAidWithCashTransaction = exports.listMarriageAids = exports.recordQittaPayment = exports.createQitta = exports.listQittat = exports.createExpenseWithCashTransaction = exports.listExpenses = exports.recordPaymentAtomic = exports.listPayments = exports.updateYearConfig = exports.createYearConfig = exports.listYearConfigs = exports.batchMoveMembers = exports.removeMemberFromGroup = exports.assignMemberToGroup = exports.deleteGroup = exports.restoreGroup = exports.archiveGroup = exports.changeGroupLeader = exports.updateGroup = exports.createGroup = exports.listGroups = exports.toggleArchiveMember = exports.updateMember = exports.createMember = exports.listMembers = void 0;
const functions = __importStar(require("firebase-functions"));
const admin = __importStar(require("firebase-admin"));
const crypto = __importStar(require("crypto"));
const db = admin.firestore();
// ============================================================
// Session Validation Helper
// ============================================================
function hashSessionToken(token) {
    return crypto.createHash("sha256").update(token).digest("hex");
}
async function validateSessionAndGetUser(authHeader) {
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        throw new functions.https.HttpsError("unauthenticated", "جلسة غير صالحة.");
    }
    const sessionToken = authHeader.substring(7);
    const sessionTokenHash = hashSessionToken(sessionToken);
    const sessionRef = db.collection("sessions").doc(sessionTokenHash);
    const sessionDoc = await sessionRef.get();
    if (!sessionDoc.exists) {
        throw new functions.https.HttpsError("unauthenticated", "جلسة غير صالحة أو منتهية.");
    }
    const sessionData = sessionDoc.data();
    const now = admin.firestore.Timestamp.now();
    if (sessionData.revoked_at || sessionData.expires_at.toMillis() < now.toMillis()) {
        throw new functions.https.HttpsError("unauthenticated", "جلسة منتهية أو ملغاة.");
    }
    const userRef = db.collection("system_users").doc(sessionData.user_id);
    const userDoc = await userRef.get();
    if (!userDoc.exists) {
        throw new functions.https.HttpsError("unauthenticated", "المستخدم غير موجود.");
    }
    const userData = userDoc.data();
    if (userData.status === "معطل") {
        throw new functions.https.HttpsError("permission-denied", "هذا الحساب معطل حالياً.");
    }
    return { userId: sessionData.user_id, userData };
}
function throwError(code, message) {
    throw new functions.https.HttpsError(code, message);
}
async function writeAuditLog(action, performedByUid, targetUserId, details) {
    try {
        const sanitizedDetails = {};
        const sensitiveKeys = [
            'password', 'password_hash', 'password_salt', 'session_token',
            'token', 'secret', 'credential', 'email', 'customToken',
        ];
        for (const [key, value] of Object.entries(details)) {
            if (sensitiveKeys.includes(key.toLowerCase()))
                continue;
            sanitizedDetails[key] = value;
        }
        await db.collection("audit_logs").doc().set({
            action,
            performedByUid,
            targetUserId,
            timestamp: admin.firestore.FieldValue.serverTimestamp(),
            details: sanitizedDetails,
        });
    }
    catch (error) {
        console.error("Failed to write audit log:", error);
    }
}
function checkPermission(userData, page) {
    if (userData.role === "مدير الصندوق")
        return true;
    return userData.permissions?.includes(page) ?? false;
}
function requirePermission(userData, page) {
    if (!checkPermission(userData, page)) {
        throw new functions.https.HttpsError("permission-denied", `غير مصرح بالوصول إلى ${page}`);
    }
}
// ============================================================
// Helpers for data conversion
// ============================================================
function toHalalas(sar) {
    const n = Number(sar);
    if (!Number.isFinite(n))
        return 0;
    return Math.round(n * 100);
}
function fromHalalas(halalas) {
    if (!Number.isFinite(halalas))
        return 0;
    return Math.round(halalas) / 100;
}
function toMember(docSnap) {
    const data = docSnap.data();
    return {
        id: docSnap.id,
        serial: data.serial,
        name: data.name,
        nationalId: data.national_id,
        birthDate: data.birth_date?.toDate?.()?.toISOString().split('T')[0] ?? '',
        groupId: data.group_id,
        groupName: data.group_name,
        joinDate: data.join_date?.toDate?.()?.toISOString().split('T')[0] ?? '',
        memberStatus: data.member_status,
        subscriptionStatus: data.subscription_status,
        phone: data.phone,
    };
}
function toGroup(docSnap) {
    const data = docSnap.data();
    return {
        id: docSnap.id,
        name: data.name,
        leaderId: data.leader_id,
        leaderUserId: data.leader_user_id,
        leaderName: data.leader_name,
        description: data.description,
        createdAt: data.created_at?.toDate?.()?.toISOString().split('T')[0] ?? '',
    };
}
function toYearConfig(docSnap) {
    const data = docSnap.data();
    return {
        year: data.year,
        foundingFee: data.founding_fee,
        monthlyFee: data.monthly_fee,
        monthsCount: data.months_count ?? 12,
    };
}
function toPayment(docSnap) {
    const data = docSnap.data();
    return {
        id: docSnap.id,
        memberId: data.member_id,
        memberName: data.member_name,
        nationalId: data.national_id,
        groupId: data.group_id,
        groupName: data.group_name,
        year: data.year,
        monthsLabel: data.months_label,
        allocatedToFounding: fromHalalas(data.allocated_to_founding_halalas ?? 0),
        allocatedMonthIndices: data.allocated_month_indices,
        dueAmount: fromHalalas(data.due_halalas_snapshot ?? 0),
        amount: fromHalalas(data.amount_halalas),
        remainingAmount: fromHalalas(data.remaining_halalas_snapshot ?? 0),
        paymentMethod: data.payment_method,
        date: data.date,
        status: data.status,
        notes: data.notes ?? '',
        idempotencyKey: data.idempotency_key,
        createdAt: data.created_at?.toDate?.()?.toISOString(),
    };
}
function toExpense(docSnap) {
    const data = docSnap.data();
    return {
        id: docSnap.id,
        operationNumber: data.operation_number,
        year: data.year,
        title: data.title,
        reason: data.reason,
        category: data.category,
        amount: fromHalalas(data.amount_halalas),
        balanceBefore: fromHalalas(data.balance_before_halalas),
        balanceAfter: fromHalalas(data.balance_after_halalas),
        date: data.date,
        recordedBy: data.recorded_by,
        notes: data.notes ?? '',
    };
}
// ============================================================
// MEMBERS API
// ============================================================
exports.listMembers = functions.https.onCall(async (data, context) => {
    const { userId, userData } = await validateSessionAndGetUser(context.rawRequest?.headers?.authorization);
    requirePermission(userData, "members");
    const { groupId } = data;
    const membersRef = db.collection("members");
    let q = membersRef.orderBy("serial");
    if (groupId) {
        q = q.where("group_id", "==", groupId).orderBy("serial");
    }
    else if (userData.role === "رئيس المجموعة" && userData.group_id) {
        q = q.where("group_id", "==", userData.group_id).orderBy("serial");
    }
    const snap = await q.get();
    return snap.docs.map(toMember);
});
exports.createMember = functions.https.onCall(async (data, context) => {
    const { userId, userData } = await validateSessionAndGetUser(context.rawRequest?.headers?.authorization);
    requirePermission(userData, "members");
    const { name, nationalId, birthDate, groupId, phone, memberStatus, subscriptionStatus } = data;
    if (!name || !nationalId || !birthDate || !groupId) {
        throwError("invalid-argument", "جميع الحقول مطلوبة.");
    }
    const cleanNationalId = nationalId.trim();
    const memberId = crypto.randomUUID();
    const now = admin.firestore.Timestamp.now();
    // Use transaction for atomic serial generation and duplicate check
    await db.runTransaction(async (transaction) => {
        // Get or create counter for serial numbers
        const counterRef = db.collection('counters').doc('members_serial');
        const counterSnap = await transaction.get(counterRef);
        const nextSerial = (counterSnap.exists ? counterSnap.data()?.value : 0) + 1;
        // Check duplicate national_id
        const existingQuery = db.collection('members').where('national_id', '==', cleanNationalId).limit(1);
        const existingSnap = await existingQuery.get();
        if (!existingSnap.empty) {
            throwError("already-exists", "رقم الهوية مسجل مسبقاً لعضو آخر في الصندوق.");
        }
        // Verify group exists
        const groupRef = db.collection('groups').doc(groupId);
        const groupSnap = await transaction.get(groupRef);
        if (!groupSnap.exists) {
            throwError("invalid-argument", "المجموعة المحددة غير موجودة.");
        }
        const groupName = groupSnap.data().name;
        // Create member
        transaction.set(db.collection('members').doc(memberId), {
            serial: nextSerial,
            name: name.trim(),
            national_id: cleanNationalId,
            birth_date: birthDate,
            group_id: groupId,
            group_name: groupName,
            join_date: new Date().toISOString().split('T')[0],
            member_status: memberStatus ?? "نشط",
            subscription_status: subscriptionStatus ?? "متأخر",
            phone: phone?.trim() || "",
            created_at: now,
        });
        // Update counter
        transaction.set(counterRef, { value: nextSerial }, { merge: true });
        // Sync member directory
        transaction.set(db.collection('member_directory').doc(memberId), {
            name: name.trim(),
            group_id: groupId,
            group_name: groupName,
            member_status: memberStatus ?? "نشط",
            updated_at: now,
        });
    });
    await writeAuditLog("member_created", userId, memberId, {
        name: name.trim(),
        nationalId: cleanNationalId,
        groupId,
    });
    return { success: true, member: { id: memberId, serial: 0, name: name.trim(), groupId } }; // serial will be fetched on next list
});
exports.updateMember = functions.https.onCall(async (data, context) => {
    const { userId, userData } = await validateSessionAndGetUser(context.rawRequest?.headers?.authorization);
    requirePermission(userData, "members");
    const { id, ...updateData } = data;
    if (!id)
        throwError("invalid-argument", "معرف العضو مطلوب.");
    const memberRef = db.collection("members").doc(id);
    await db.runTransaction(async (transaction) => {
        const memberSnap = await transaction.get(memberRef);
        if (!memberSnap.exists)
            throwError("not-found", "العضو غير موجود.");
        const updateFields = { updated_at: admin.firestore.FieldValue.serverTimestamp() };
        if (updateData.name !== undefined)
            updateFields.name = updateData.name.trim();
        if (updateData.nationalId !== undefined) {
            const cleanNationalId = updateData.nationalId.trim();
            // Check duplicate national_id within transaction
            const existingQuery = db.collection("members").where("national_id", "==", cleanNationalId).limit(1);
            const existingSnap = await existingQuery.get();
            if (!existingSnap.empty && existingSnap.docs[0].id !== id) {
                throwError("already-exists", "رقم الهوية مسجل مسبقاً لعضو آخر.");
            }
            updateFields.national_id = cleanNationalId;
        }
        if (updateData.birthDate !== undefined)
            updateFields.birth_date = updateData.birthDate;
        if (updateData.groupId !== undefined) {
            const groupRef = db.collection("groups").doc(updateData.groupId);
            const groupSnap = await transaction.get(groupRef);
            if (!groupSnap.exists)
                throwError("invalid-argument", "المجموعة المحددة غير موجودة.");
            updateFields.group_id = updateData.groupId;
            updateFields.group_name = groupSnap.data().name;
        }
        if (updateData.memberStatus !== undefined)
            updateFields.member_status = updateData.memberStatus;
        if (updateData.subscriptionStatus !== undefined)
            updateFields.subscription_status = updateData.subscriptionStatus;
        if (updateData.phone !== undefined)
            updateFields.phone = updateData.phone.trim();
        transaction.update(memberRef, updateFields);
        // Sync member directory
        const currentData = memberSnap.data();
        const updatedData = { ...currentData, ...updateFields };
        transaction.set(db.collection("member_directory").doc(id), {
            name: updatedData.name,
            group_id: updatedData.group_id,
            group_name: updatedData.group_name,
            member_status: updatedData.member_status,
            updated_at: admin.firestore.FieldValue.serverTimestamp(),
        }, { merge: true });
    });
    await writeAuditLog("member_updated", userId, id, { changedFields: Object.keys(updateData) });
    return { success: true };
});
exports.toggleArchiveMember = functions.https.onCall(async (data, context) => {
    const { userId, userData } = await validateSessionAndGetUser(context.rawRequest?.headers?.authorization);
    requirePermission(userData, "members");
    const { id } = data;
    const memberRef = db.collection("members").doc(id);
    await db.runTransaction(async (transaction) => {
        const snap = await transaction.get(memberRef);
        if (!snap.exists)
            throwError("not-found", "العضو غير موجود.");
        const current = snap.data().member_status;
        const nextStatus = current === "نشط" ? "موقوف" : "نشط";
        transaction.update(memberRef, { member_status: nextStatus, updated_at: admin.firestore.FieldValue.serverTimestamp() });
        transaction.update(db.collection("member_directory").doc(id), {
            member_status: nextStatus,
            updated_at: admin.firestore.FieldValue.serverTimestamp()
        });
    });
    await writeAuditLog("member_toggled_archive", userId, id, { previousStatus: "نشط", newStatus: "موقوف" });
    return { success: true, nextStatus: "موقوف" };
});
// ============================================================
// GROUPS API
// ============================================================
exports.listGroups = functions.https.onCall(async (data, context) => {
    const { userId, userData } = await validateSessionAndGetUser(context.rawRequest?.headers?.authorization);
    requirePermission(userData, "groups");
    const groupsRef = db.collection("groups");
    let q = groupsRef.orderBy("created_at", "desc");
    if (userData.role === "رئيس المجموعة" && userData.group_id) {
        q = q.where(admin.firestore.FieldPath.documentId(), "==", userData.group_id);
    }
    const snap = await q.get();
    return snap.docs.map(toGroup);
});
exports.createGroup = functions.https.onCall(async (data, context) => {
    const { userId, userData } = await validateSessionAndGetUser(context.rawRequest?.headers?.authorization);
    requirePermission(userData, "groups");
    const { name, leaderId, description } = data;
    if (!name || !leaderId)
        throwError("invalid-argument", "اسم المجموعة ورئيسها مطلوبان.");
    const leaderDoc = await db.collection("members").doc(leaderId).get();
    if (!leaderDoc.exists)
        throwError("invalid-argument", "رئيس المجموعة المحدد غير موجود.");
    const matchingUser = await db.collection("system_users")
        .where("name", "==", leaderDoc.data().name)
        .where("role", "==", "رئيس المجموعة")
        .limit(1)
        .get();
    const groupId = crypto.randomUUID();
    await db.collection("groups").doc(groupId).set({
        name: name.trim(),
        leader_id: leaderId,
        leader_user_id: matchingUser.docs[0]?.id || null,
        leader_name: leaderDoc.data().name,
        description: description.trim(),
        created_at: admin.firestore.Timestamp.now(),
    });
    await writeAuditLog("group_created", userId, groupId, { name: name.trim(), leaderId });
    return { success: true, group: { id: groupId, name: name.trim(), leaderId } };
});
exports.updateGroup = functions.https.onCall(async (data, context) => {
    const { userId, userData } = await validateSessionAndGetUser(context.rawRequest?.headers?.authorization);
    requirePermission(userData, "groups");
    const { id, ...updateData } = data;
    if (!id)
        throwError("invalid-argument", "معرف المجموعة مطلوب.");
    const groupRef = db.collection("groups").doc(id);
    const snap = await groupRef.get();
    if (!snap.exists)
        throwError("not-found", "المجموعة غير موجودة.");
    const updateFields = { updated_at: admin.firestore.FieldValue.serverTimestamp() };
    if (updateData.name !== undefined)
        updateFields.name = updateData.name.trim();
    if (updateData.description !== undefined)
        updateFields.description = updateData.description.trim();
    if (updateData.leaderId !== undefined) {
        const leaderDoc = await db.collection("members").doc(updateData.leaderId).get();
        if (!leaderDoc.exists)
            throwError("invalid-argument", "رئيس المجموعة المحدد غير موجود.");
        const matchingUser = await db.collection("system_users")
            .where("name", "==", leaderDoc.data().name)
            .where("role", "==", "رئيس المجموعة")
            .limit(1)
            .get();
        updateFields.leader_id = updateData.leaderId;
        updateFields.leader_user_id = matchingUser.docs[0]?.id || null;
        updateFields.leader_name = leaderDoc.data().name;
    }
    await groupRef.update(updateFields);
    await writeAuditLog("group_updated", userId, id, { changedFields: Object.keys(updateFields) });
    return { success: true };
});
exports.changeGroupLeader = functions.https.onCall(async (data, context) => {
    const { userId, userData } = await validateSessionAndGetUser(context.rawRequest?.headers?.authorization);
    requirePermission(userData, "groups");
    const { groupId, newLeaderId, newLeaderUserId } = data;
    const leaderDoc = await db.collection("members").doc(newLeaderId).get();
    if (!leaderDoc.exists)
        throwError("invalid-argument", "العضو المحدد غير موجود.");
    const grp = await db.collection("groups").doc(groupId).get();
    if (!grp.exists)
        throwError("not-found", "المجموعة غير موجودة.");
    const matchedUser = newLeaderUserId
        ? await db.collection("system_users").doc(newLeaderUserId).get()
        : await db.collection("system_users")
            .where("name", "==", leaderDoc.data().name)
            .where("role", "==", "رئيس المجموعة")
            .limit(1)
            .get();
    let matchedUserId = null;
    if (newLeaderUserId) {
        if (matchedUser.exists) {
            matchedUserId = matchedUser.id;
        }
    }
    else {
        const querySnap = matchedUser;
        if (!querySnap.empty) {
            matchedUserId = querySnap.docs[0].id;
        }
    }
    await db.collection("groups").doc(groupId).update({
        leader_id: leaderDoc.id,
        leader_user_id: matchedUserId,
        leader_name: leaderDoc.data().name,
    });
    await writeAuditLog("group_leader_changed", userId, groupId, { newLeaderId });
    return { success: true };
});
// ============================================================
// ADDITIONAL GROUPS API - Archive, Delete, Batch Operations
// ============================================================
exports.archiveGroup = functions.https.onCall(async (data, context) => {
    const { userId, userData } = await validateSessionAndGetUser(context.rawRequest?.headers?.authorization);
    requirePermission(userData, "groups");
    const { groupId } = data;
    if (!groupId)
        throwError("invalid-argument", "معرف المجموعة مطلوب.");
    const groupRef = db.collection("groups").doc(groupId);
    const groupSnap = await groupRef.get();
    if (!groupSnap.exists)
        throwError("not-found", "المجموعة غير موجودة.");
    const groupData = groupSnap.data();
    if (groupData.archived === true) {
        throwError("failed-precondition", "المجموعة مؤرشفة بالفعل.");
    }
    // Check if group has active members
    const membersSnap = await db.collection("members")
        .where("group_id", "==", groupId)
        .where("member_status", "==", "نشط")
        .limit(1)
        .get();
    if (!membersSnap.empty) {
        throwError("failed-precondition", "لا يمكن أرشفة مجموعة بها أعضاء نشطون. انقل الأعضاء أولاً.");
    }
    await groupRef.update({
        archived: true,
        archived_at: admin.firestore.FieldValue.serverTimestamp(),
        archived_by: userId,
    });
    await writeAuditLog("group_archived", userId, groupId, { groupName: groupData.name });
    return { success: true, message: "تم أرشفة المجموعة بنجاح." };
});
exports.restoreGroup = functions.https.onCall(async (data, context) => {
    const { userId, userData } = await validateSessionAndGetUser(context.rawRequest?.headers?.authorization);
    requirePermission(userData, "groups");
    const { groupId } = data;
    if (!groupId)
        throwError("invalid-argument", "معرف المجموعة مطلوب.");
    const groupRef = db.collection("groups").doc(groupId);
    const groupSnap = await groupRef.get();
    if (!groupSnap.exists)
        throwError("not-found", "المجموعة غير موجودة.");
    const groupData = groupSnap.data();
    if (groupData.archived !== true) {
        throwError("failed-precondition", "المجموعة غير مؤرشفة.");
    }
    await groupRef.update({
        archived: false,
        archived_at: admin.firestore.FieldValue.delete(),
        archived_by: admin.firestore.FieldValue.delete(),
    });
    await writeAuditLog("group_restored", userId, groupId, { groupName: groupData.name });
    return { success: true, message: "تم استعادة المجموعة بنجاح." };
});
exports.deleteGroup = functions.https.onCall(async (data, context) => {
    const { userId, userData } = await validateSessionAndGetUser(context.rawRequest?.headers?.authorization);
    requirePermission(userData, "groups");
    const { groupId } = data;
    if (!groupId)
        throwError("invalid-argument", "معرف المجموعة مطلوب.");
    const groupRef = db.collection("groups").doc(groupId);
    const groupSnap = await groupRef.get();
    if (!groupSnap.exists)
        throwError("not-found", "المجموعة غير موجودة.");
    const groupData = groupSnap.data();
    // Check if group has any members (active or archived)
    const membersSnap = await db.collection("members")
        .where("group_id", "==", groupId)
        .limit(1)
        .get();
    if (!membersSnap.empty) {
        throwError("failed-precondition", "لا يمكن حذف مجموعة بها أعضاء. أرشف المجموعة بدلاً من الحذف.");
    }
    // Check for related financial data
    const [paymentsSnap, duesSnap, qittatSnap] = await Promise.all([
        db.collection("payments").where("group_id", "==", groupId).limit(1).get(),
        db.collection("dues").where("group_id", "==", groupId).limit(1).get(),
        db.collection("qittat").where("participants", "array-contains-any", [groupId]).limit(1).get(), // This might not work, but checking
    ]);
    if (!paymentsSnap.empty || !duesSnap.empty) {
        throwError("failed-precondition", "لا يمكن حذف مجموعة لها سجلات مالية. استخدم الأرشفة بدلاً من الحذف.");
    }
    // Soft delete - mark as deleted instead of hard delete
    await groupRef.update({
        deleted: true,
        deleted_at: admin.firestore.FieldValue.serverTimestamp(),
        deleted_by: userId,
        name: `[محذوفة] ${groupData.name}`,
    });
    await writeAuditLog("group_deleted", userId, groupId, { groupName: groupData.name });
    return { success: true, message: "تم حذف المجموعة (تعطيل ناعم)." };
});
exports.assignMemberToGroup = functions.https.onCall(async (data, context) => {
    const { userId, userData } = await validateSessionAndGetUser(context.rawRequest?.headers?.authorization);
    requirePermission(userData, "groups");
    const { memberId, groupId } = data;
    if (!memberId || !groupId)
        throwError("invalid-argument", "معرف العضو والمجموعة مطلوبان.");
    const memberRef = db.collection("members").doc(memberId);
    const memberSnap = await memberRef.get();
    if (!memberSnap.exists)
        throwError("not-found", "العضو غير موجود.");
    const groupRef = db.collection("groups").doc(groupId);
    const groupSnap = await groupRef.get();
    if (!groupSnap.exists)
        throwError("not-found", "المجموعة غير موجودة.");
    const groupData = groupSnap.data();
    if (groupData.archived === true || groupData.deleted === true) {
        throwError("failed-precondition", "لا يمكن إضافة أعضاء لمجموعة مؤرشفة أو محذوفة.");
    }
    const memberData = memberSnap.data();
    const previousGroupId = memberData.group_id;
    const previousGroupName = memberData.group_name;
    const now = admin.firestore.Timestamp.now();
    await db.runTransaction(async (transaction) => {
        // Update member
        transaction.update(memberRef, {
            group_id: groupId,
            group_name: groupData.name,
            updated_at: now,
        });
        // Update member directory
        transaction.update(db.collection("member_directory").doc(memberId), {
            group_id: groupId,
            group_name: groupData.name,
            updated_at: now,
        });
    });
    // If moving from another group, update previous group's member count if needed
    if (previousGroupId && previousGroupId !== groupId) {
        await writeAuditLog("member_moved_between_groups", userId, memberId, {
            memberName: memberData.name,
            fromGroupId: previousGroupId,
            fromGroupName: previousGroupName,
            toGroupId: groupId,
            toGroupName: groupData.name,
        });
    }
    else {
        await writeAuditLog("member_assigned_to_group", userId, memberId, {
            memberName: memberData.name,
            groupId,
            groupName: groupData.name,
        });
    }
    return { success: true, message: "تم تعيين العضو للمجموعة بنجاح." };
});
exports.removeMemberFromGroup = functions.https.onCall(async (data, context) => {
    const { userId, userData } = await validateSessionAndGetUser(context.rawRequest?.headers?.authorization);
    requirePermission(userData, "groups");
    const { memberId } = data;
    if (!memberId)
        throwError("invalid-argument", "معرف العضو مطلوب.");
    const memberRef = db.collection("members").doc(memberId);
    const memberSnap = await memberRef.get();
    if (!memberSnap.exists)
        throwError("not-found", "العضو غير موجود.");
    const memberData = memberSnap.data();
    const previousGroupId = memberData.group_id;
    const previousGroupName = memberData.group_name;
    const now = admin.firestore.Timestamp.now();
    await db.runTransaction(async (transaction) => {
        transaction.update(memberRef, {
            group_id: null,
            group_name: "",
            updated_at: now,
        });
        transaction.update(db.collection("member_directory").doc(memberId), {
            group_id: null,
            group_name: "",
            updated_at: now,
        });
    });
    await writeAuditLog("member_removed_from_group", userId, memberId, {
        memberName: memberData.name,
        fromGroupId: previousGroupId,
        fromGroupName: previousGroupName,
    });
    return { success: true, message: "تم إزالة العضو من المجموعة بنجاح." };
});
exports.batchMoveMembers = functions.https.onCall(async (data, context) => {
    const { userId, userData } = await validateSessionAndGetUser(context.rawRequest?.headers?.authorization);
    requirePermission(userData, "groups");
    const { memberIds, targetGroupId } = data;
    if (!memberIds || memberIds.length === 0 || !targetGroupId) {
        throwError("invalid-argument", "قائمة الأعضاء والمجموعة المستهدفة مطلوبة.");
    }
    const targetGroupRef = db.collection("groups").doc(targetGroupId);
    const targetGroupSnap = await targetGroupRef.get();
    if (!targetGroupSnap.exists)
        throwError("not-found", "المجموعة المستهدفة غير موجودة.");
    const targetGroupData = targetGroupSnap.data();
    if (targetGroupData.archived === true || targetGroupData.deleted === true) {
        throwError("failed-precondition", "لا يمكن نقل أعضاء لمجموعة مؤرشفة أو محذوفة.");
    }
    const batch = db.batch();
    const now = admin.firestore.Timestamp.now();
    let movedCount = 0;
    for (const memberId of memberIds) {
        const memberRef = db.collection("members").doc(memberId);
        const memberSnap = await memberRef.get();
        if (!memberSnap.exists)
            continue;
        const memberData = memberSnap.data();
        if (memberData.group_id === targetGroupId)
            continue; // Already in target group
        batch.update(memberRef, {
            group_id: targetGroupId,
            group_name: targetGroupData.name,
            updated_at: now,
        });
        batch.update(db.collection("member_directory").doc(memberId), {
            group_id: targetGroupId,
            group_name: targetGroupData.name,
            updated_at: now,
        });
        movedCount++;
    }
    if (movedCount > 0) {
        await batch.commit();
        await writeAuditLog("batch_members_moved", userId, targetGroupId, {
            memberCount: movedCount,
            targetGroupId,
            targetGroupName: targetGroupData.name,
        });
    }
    return { success: true, movedCount, message: `تم نقل ${movedCount} عضو بنجاح.` };
});
// ============================================================
// YEAR CONFIGS API
// ============================================================
exports.listYearConfigs = functions.https.onCall(async (data, context) => {
    const { userId, userData } = await validateSessionAndGetUser(context.rawRequest?.headers?.authorization);
    // All authenticated users can read year configs
    const snap = await db.collection("year_configs").orderBy("year").get();
    return snap.docs.map(toYearConfig);
});
exports.createYearConfig = functions.https.onCall(async (data, context) => {
    const { userId, userData } = await validateSessionAndGetUser(context.rawRequest?.headers?.authorization);
    requirePermission(userData, "settings");
    const { year, foundingFee, monthlyFee, monthsCount } = data;
    if (!year || foundingFee < 0 || monthlyFee < 0)
        throwError("invalid-argument", "قيم غير صحيحة.");
    const existing = await db.collection("year_configs").doc(String(year)).get();
    if (existing.exists)
        throwError("already-exists", `السنة المالية ${year} موجودة بالفعل.`);
    await db.collection("year_configs").doc(String(year)).set({
        year,
        founding_fee: Math.round(foundingFee * 100),
        monthly_fee: Math.round(monthlyFee * 100),
        months_count: monthsCount ?? 12,
    });
    await writeAuditLog("year_config_created", userId, String(year), { year, foundingFee, monthlyFee });
    return { success: true };
});
exports.updateYearConfig = functions.https.onCall(async (data, context) => {
    const { userId, userData } = await validateSessionAndGetUser(context.rawRequest?.headers?.authorization);
    requirePermission(userData, "settings");
    const { year, foundingFee, monthlyFee, monthsCount } = data;
    if (!year)
        throwError("invalid-argument", "السنة مطلوبة.");
    await db.collection("year_configs").doc(String(year)).update({
        founding_fee: Math.round(foundingFee * 100),
        monthly_fee: Math.round(monthlyFee * 100),
        months_count: monthsCount ?? 12,
    });
    await writeAuditLog("year_config_updated", userId, String(year), { year, foundingFee, monthlyFee });
    return { success: true };
});
// ============================================================
// PAYMENTS API
// ============================================================
exports.listPayments = functions.https.onCall(async (data, context) => {
    const { userId, userData } = await validateSessionAndGetUser(context.rawRequest?.headers?.authorization);
    requirePermission(userData, "payments");
    const paymentsRef = db.collection("payments");
    let q = paymentsRef.orderBy("date", "desc");
    if (userData.role === "رئيس المجموعة" && userData.group_id) {
        q = q.where("group_id", "==", userData.group_id);
    }
    const snap = await q.get();
    return snap.docs.map(toPayment);
});
exports.recordPaymentAtomic = functions.https.onCall(async (data, context) => {
    const { userId, userData } = await validateSessionAndGetUser(context.rawRequest?.headers?.authorization);
    requirePermission(userData, "payments");
    const { payment, duesToUpdate, cashTransaction } = data;
    if (!payment || !duesToUpdate || !cashTransaction) {
        throwError("invalid-argument", "بيانات ناقصة.");
    }
    const idempotencyKey = cashTransaction.idempotencyKey;
    const existingTx = await db.collection("financial_transactions").doc(idempotencyKey).get();
    if (existingTx.exists) {
        throwError("already-exists", "تم تسجيل هذه الدفعة مسبقاً (مفتاح منع التكرار)");
    }
    return await db.runTransaction(async (transaction) => {
        // 1. Verify all dues exist and have enough remaining
        const dueRefs = duesToUpdate.map(d => db.collection("dues").doc(d.dueId));
        const dueSnaps = await Promise.all(dueRefs.map(ref => transaction.get(ref)));
        for (let i = 0; i < duesToUpdate.length; i++) {
            const dueSnap = dueSnaps[i];
            const dueUpdate = duesToUpdate[i];
            if (!dueSnap.exists)
                throwError("not-found", `المستحق ${dueUpdate.dueId} غير موجود`);
            const dueData = dueSnap.data();
            const remainingH = dueData.amount_remaining_halalas ?? 0;
            if (toHalalas(dueUpdate.paidAmount) > remainingH) {
                throwError("invalid-argument", `المبلغ المدفوع يتجاوز المتبقي في المستحق ${dueUpdate.dueId}`);
            }
        }
        // 2. Update each due
        for (let i = 0; i < duesToUpdate.length; i++) {
            const dueUpdate = duesToUpdate[i];
            const dueRef = dueRefs[i];
            const dueSnap = dueSnaps[i];
            const dueData = dueSnap.data();
            const newPaidH = (dueData.amount_paid_halalas ?? 0) + toHalalas(dueUpdate.paidAmount);
            const newRemainingH = Math.max(0, (dueData.amount_due_halalas ?? 0) - newPaidH);
            let newStatus = dueData.status;
            if (newRemainingH === 0)
                newStatus = 'paid';
            else if (newPaidH > 0)
                newStatus = 'partial';
            else if (dueData.status === 'upcoming')
                newStatus = 'overdue';
            transaction.update(dueRef, {
                amount_paid_halalas: newPaidH,
                amount_remaining_halalas: newRemainingH,
                status: newStatus,
                updated_at: admin.firestore.FieldValue.serverTimestamp(),
            });
        }
        // 3. Create payment record
        const paymentId = crypto.randomUUID();
        const paymentRef = db.collection("payments").doc(paymentId);
        transaction.set(paymentRef, {
            member_id: payment.memberId,
            member_name: payment.memberName,
            national_id: payment.nationalId,
            group_id: payment.groupId,
            group_name: payment.groupName,
            year: payment.year,
            months_label: payment.monthsLabel,
            allocated_to_founding_halalas: Math.round((payment.allocatedToFounding ?? 0) * 100),
            allocated_month_indices: payment.allocatedMonthIndices,
            due_halalas_snapshot: Math.round(payment.dueAmount * 100),
            amount_halalas: Math.round(payment.amount * 100),
            remaining_halalas_snapshot: Math.round(payment.remainingAmount * 100),
            payment_method: payment.paymentMethod,
            date: payment.date,
            status: payment.status,
            notes: payment.notes,
            idempotency_key: idempotencyKey,
            created_at: admin.firestore.FieldValue.serverTimestamp(),
        });
        // 4. Create cash transaction
        const cashTxId = crypto.randomUUID();
        const cashTxRef = db.collection("cash_transactions").doc(cashTxId);
        transaction.set(cashTxRef, {
            direction: cashTransaction.direction,
            category: cashTransaction.category,
            amount_halalas: Math.round(cashTransaction.amount * 100),
            date: cashTransaction.date,
            year: cashTransaction.year,
            member_id: cashTransaction.memberId ?? null,
            member_name: cashTransaction.memberName ?? null,
            group_id: cashTransaction.groupId ?? null,
            group_name: cashTransaction.groupName ?? null,
            source_type: cashTransaction.sourceType,
            source_id: cashTransaction.sourceId,
            notes: cashTransaction.notes,
            idempotency_key: idempotencyKey,
            created_at: admin.firestore.FieldValue.serverTimestamp(),
        });
        // 5. Record idempotency keys
        transaction.set(db.collection("financial_transactions").doc(idempotencyKey), {
            idempotency_key: idempotencyKey,
            type: 'payment',
            reference_id: paymentId,
            created_at: admin.firestore.FieldValue.serverTimestamp(),
        });
        transaction.set(db.collection("financial_transactions").doc(cashTransaction.idempotencyKey + "_cash"), {
            idempotency_key: cashTransaction.idempotencyKey + "_cash",
            type: 'cash_transaction',
            reference_id: cashTxId,
            created_at: admin.firestore.FieldValue.serverTimestamp(),
        });
        return { paymentId, cashTransactionId: cashTxId };
    });
});
// ============================================================
// EXPENSES API
// ============================================================
exports.listExpenses = functions.https.onCall(async (data, context) => {
    const { userId, userData } = await validateSessionAndGetUser(context.rawRequest?.headers?.authorization);
    requirePermission(userData, "expenses");
    const snap = await db.collection("expenses").orderBy("date", "desc").get();
    return snap.docs.map(toExpense);
});
exports.createExpenseWithCashTransaction = functions.https.onCall(async (data, context) => {
    const { userId, userData } = await validateSessionAndGetUser(context.rawRequest?.headers?.authorization);
    requirePermission(userData, "expenses");
    const { expenseData, cashTxData } = data;
    const expenseId = crypto.randomUUID();
    const cashTxId = crypto.randomUUID();
    const now = admin.firestore.Timestamp.now();
    const expense = {
        id: expenseId,
        operationNumber: `EXP-${expenseData.year}-${String(Date.now()).slice(-6)}`,
        year: expenseData.year,
        title: expenseData.title,
        reason: expenseData.reason,
        category: expenseData.category,
        amount: expenseData.amount,
        balanceBefore: 0,
        balanceAfter: 0,
        date: expenseData.date,
        recordedBy: expenseData.recordedBy,
        notes: expenseData.notes,
        cashTransactionId: cashTxId,
    };
    const cashTx = {
        ...cashTxData,
        id: cashTxId,
        sourceId: expenseId,
        createdAt: now,
    };
    await db.runTransaction(async (transaction) => {
        transaction.set(db.collection("expenses").doc(expenseId), {
            operation_number: expense.operationNumber,
            year: expense.year,
            title: expense.title,
            reason: expense.reason,
            category: expense.category,
            amount_halalas: Math.round(expense.amount * 100),
            balance_before_halalas: 0,
            balance_after_halalas: 0,
            date: expense.date,
            recorded_by: expense.recordedBy,
            notes: expense.notes,
            cash_transaction_id: cashTxId,
            created_at: now,
        });
        transaction.set(db.collection("cash_transactions").doc(cashTxId), {
            direction: cashTx.direction,
            category: cashTx.category,
            amount_halalas: Math.round(cashTx.amount * 100),
            date: cashTx.date,
            year: cashTx.year,
            member_id: cashTx.memberId ?? null,
            member_name: cashTx.memberName ?? null,
            group_id: cashTx.groupId ?? null,
            group_name: cashTx.groupName ?? null,
            source_type: cashTx.sourceType,
            source_id: cashTx.sourceId,
            description: cashTx.description ?? '',
            notes: cashTx.notes ?? '',
            recorded_by: cashTx.recordedBy ?? '',
            idempotency_key: cashTx.idempotencyKey,
            created_at: now,
        });
    });
    await writeAuditLog("expense_created", userId, expenseId, {
        title: expense.title,
        amount: expense.amount,
        category: expense.category
    });
    return { success: true, expense, cashTransaction: cashTx };
});
// ============================================================
// QITTAT API
// ============================================================
exports.listQittat = functions.https.onCall(async (data, context) => {
    const { userId, userData } = await validateSessionAndGetUser(context.rawRequest?.headers?.authorization);
    requirePermission(userData, "qittat");
    const snap = await db.collection("qittat").orderBy("created_at", "desc").get();
    return snap.docs.map(doc => {
        const data = doc.data();
        return {
            id: doc.id,
            name: data.name,
            reason: data.reason,
            description: data.description,
            createdAt: data.created_at?.toDate?.()?.toISOString().split('T')[0] ?? '',
            totalAmount: fromHalalas(data.total_amount_halalas),
            distributionMode: data.distribution_mode,
            status: data.status,
            participants: (data.participants ?? []).map((p) => ({
                memberId: p.member_id,
                memberName: p.member_name,
                shareAmount: fromHalalas(p.share_amount_halalas),
                paidAmount: fromHalalas(p.paid_amount_halalas),
                status: p.status,
            })),
        };
    });
});
exports.createQitta = functions.https.onCall(async (data, context) => {
    const { userId, userData } = await validateSessionAndGetUser(context.rawRequest?.headers?.authorization);
    requirePermission(userData, "qittat");
    const { name, reason, description, createdAt, totalAmount, distributionMode, status, participants } = data;
    const qittaId = crypto.randomUUID();
    await db.collection("qittat").doc(qittaId).set({
        name: name.trim(),
        reason: reason.trim(),
        description: description.trim(),
        created_at: admin.firestore.Timestamp.now(),
        total_amount_halalas: Math.round(totalAmount * 100),
        distribution_mode: distributionMode,
        status: status || "جديدة",
        participants: participants.map((p) => ({
            member_id: p.memberId,
            member_name: p.memberName,
            share_amount_halalas: Math.round(p.shareAmount * 100),
            paid_amount_halalas: Math.round(p.paidAmount * 100),
            status: p.status,
        })),
    });
    await writeAuditLog("qitta_created", userId, qittaId, { name, totalAmount });
    return { success: true, qitta: { id: qittaId, ...data } };
});
exports.recordQittaPayment = functions.https.onCall(async (data, context) => {
    const { userId, userData } = await validateSessionAndGetUser(context.rawRequest?.headers?.authorization);
    requirePermission(userData, "qittat");
    const { qittaId, memberId, amountPaidNow } = data;
    const qittaRef = db.collection("qittat").doc(qittaId);
    const qittaSnap = await qittaRef.get();
    if (!qittaSnap.exists)
        throwError("not-found", "القطة غير موجودة.");
    const qittaData = qittaSnap.data();
    const participants = qittaData.participants || [];
    const participantIdx = participants.findIndex((p) => p.member_id === memberId);
    if (participantIdx === -1)
        throwError("not-found", "المشارك غير موجود في هذه القطة.");
    const participant = participants[participantIdx];
    const currentPaid = fromHalalas(participant.paid_amount_halalas ?? 0);
    const shareAmount = fromHalalas(participant.share_amount_halalas ?? 0);
    const newPaid = Math.min(shareAmount, currentPaid + amountPaidNow);
    const newStatus = newPaid >= shareAmount ? 'سدد كامل المبلغ' : newPaid > 0 ? 'دفع جزئياً' : 'لم يدفع';
    participants[participantIdx] = {
        ...participant,
        paid_amount_halalas: Math.round(newPaid * 100),
        status: newStatus,
    };
    const allPaid = participants.every((p) => fromHalalas(p.paid_amount_halalas ?? 0) >= fromHalalas(p.share_amount_halalas ?? 0));
    await qittaRef.update({
        participants,
        status: allPaid ? 'مكتملة' : qittaData.status,
    });
    await writeAuditLog("qitta_payment_recorded", userId, qittaId, { memberId, amount: amountPaidNow });
    return { success: true };
});
// ============================================================
// MARRIAGE AIDS API
// ============================================================
exports.listMarriageAids = functions.https.onCall(async (data, context) => {
    const { userId, userData } = await validateSessionAndGetUser(context.rawRequest?.headers?.authorization);
    requirePermission(userData, "marriage-aid");
    const snap = await db.collection("marriage_aids").orderBy("due_date", "desc").get();
    return snap.docs.map(doc => {
        const data = doc.data();
        return {
            id: doc.id,
            memberId: data.member_id,
            memberName: data.member_name,
            nationalId: data.national_id,
            birthDate: data.birth_date,
            amount: fromHalalas(data.amount_halalas),
            dueDate: data.due_date,
            disbursementDate: data.disbursement_date,
            status: data.status,
            notes: data.notes ?? '',
        };
    });
});
exports.createMarriageAidWithCashTransaction = functions.https.onCall(async (data, context) => {
    const { userId, userData } = await validateSessionAndGetUser(context.rawRequest?.headers?.authorization);
    requirePermission(userData, "marriage-aid");
    const { aidData, cashTxData } = data;
    const aidId = crypto.randomUUID();
    const cashTxId = cashTxData ? crypto.randomUUID() : undefined;
    const now = admin.firestore.Timestamp.now();
    const batch = db.batch();
    batch.set(db.collection("marriage_aids").doc(aidId), {
        member_id: aidData.memberId,
        member_name: aidData.memberName,
        national_id: aidData.nationalId,
        birth_date: aidData.birthDate,
        amount_halalas: Math.round(aidData.amount * 100),
        due_date: aidData.dueDate,
        disbursement_date: aidData.disbursementDate,
        status: aidData.status,
        notes: aidData.notes,
        cash_transaction_id: cashTxId ?? null,
        created_at: now,
    });
    if (cashTxData && cashTxId) {
        batch.set(db.collection("cash_transactions").doc(cashTxId), {
            direction: cashTxData.direction,
            category: cashTxData.category,
            amount_halalas: Math.round(cashTxData.amount * 100),
            date: cashTxData.date,
            year: cashTxData.year,
            member_id: cashTxData.memberId ?? null,
            member_name: cashTxData.memberName ?? null,
            group_id: cashTxData.groupId ?? null,
            group_name: cashTxData.groupName ?? null,
            source_type: cashTxData.sourceType,
            source_id: cashTxData.sourceId,
            description: cashTxData.description ?? '',
            notes: cashTxData.notes ?? '',
            recorded_by: cashTxData.recordedBy ?? '',
            idempotency_key: cashTxData.idempotencyKey,
            created_at: now,
        });
    }
    await batch.commit();
    await writeAuditLog("marriage_aid_created", userId, aidId, { memberId: aidData.memberId, amount: aidData.amount });
    return { success: true };
});
exports.disburseMarriageAidWithCashTransaction = functions.https.onCall(async (data, context) => {
    const { userId, userData } = await validateSessionAndGetUser(context.rawRequest?.headers?.authorization);
    requirePermission(userData, "marriage-aid");
    const { aidId, disbursementDate, cashTxData } = data;
    const cashTxId = crypto.randomUUID();
    const now = admin.firestore.Timestamp.now();
    const batch = db.batch();
    batch.update(db.collection("marriage_aids").doc(aidId), {
        status: 'تم الصرف',
        disbursement_date: disbursementDate,
        cash_transaction_id: cashTxId,
    });
    batch.set(db.collection("cash_transactions").doc(cashTxId), {
        direction: cashTxData.direction,
        category: cashTxData.category,
        amount_halalas: Math.round(cashTxData.amount * 100),
        date: cashTxData.date,
        year: cashTxData.year,
        member_id: cashTxData.memberId ?? null,
        member_name: cashTxData.memberName ?? null,
        group_id: cashTxData.groupId ?? null,
        group_name: cashTxData.groupName ?? null,
        source_type: cashTxData.sourceType,
        source_id: cashTxData.sourceId,
        description: cashTxData.description ?? '',
        notes: cashTxData.notes ?? '',
        recorded_by: cashTxData.recordedBy ?? '',
        idempotency_key: cashTxData.idempotencyKey,
        created_at: now,
    });
    await batch.commit();
    await writeAuditLog("marriage_aid_disbursed", userId, aidId, { disbursementDate });
    return { success: true };
});
// ============================================================
// DUES API
// ============================================================
exports.createDuesForYear = functions.https.onCall(async (data, context) => {
    const { userId, userData } = await validateSessionAndGetUser(context.rawRequest?.headers?.authorization);
    requirePermission(userData, "subscriptions");
    const { year, yearConfig, members } = data;
    const batch = db.batch();
    const duesRef = db.collection("dues");
    const now = new Date().toISOString();
    let created = 0;
    let skipped = 0;
    const existingDuesQuery = await duesRef.where("year", "==", year).get();
    const existingKeys = new Set(existingDuesQuery.docs.map(d => `${d.data().member_id}_${d.data().type}_${d.data().month_key ?? 'founding'}`));
    for (const member of members) {
        if (member.memberStatus !== "نشط") {
            skipped++;
            continue;
        }
        const foundingKey = `${member.id}_founding_founding`;
        if (!existingKeys.has(foundingKey) && yearConfig.foundingFee > 0) {
            const dueId = crypto.randomUUID();
            batch.set(duesRef.doc(dueId), {
                member_id: member.id,
                member_name: member.name,
                national_id: member.nationalId,
                group_id: member.groupId,
                group_name: member.groupName,
                year,
                type: "founding",
                month_key: null,
                amount_due_halalas: toHalalas(yearConfig.foundingFee),
                amount_paid_halalas: 0,
                amount_remaining_halalas: toHalalas(yearConfig.foundingFee),
                status: "upcoming",
                created_at: admin.firestore.FieldValue.serverTimestamp(),
                updated_at: admin.firestore.FieldValue.serverTimestamp(),
            });
            created++;
        }
        for (let monthIdx = 0; monthIdx < yearConfig.monthsCount; monthIdx++) {
            const monthlyKey = `${member.id}_monthly_${monthIdx}`;
            if (!existingKeys.has(monthlyKey) && yearConfig.monthlyFee > 0) {
                const dueId = crypto.randomUUID();
                batch.set(duesRef.doc(dueId), {
                    member_id: member.id,
                    member_name: member.name,
                    national_id: member.nationalId,
                    group_id: member.groupId,
                    group_name: member.groupName,
                    year,
                    type: "monthly",
                    month_key: monthIdx,
                    amount_due_halalas: toHalalas(yearConfig.monthlyFee),
                    amount_paid_halalas: 0,
                    amount_remaining_halalas: toHalalas(yearConfig.monthlyFee),
                    status: "upcoming",
                    created_at: admin.firestore.FieldValue.serverTimestamp(),
                    updated_at: admin.firestore.FieldValue.serverTimestamp(),
                });
                created++;
            }
        }
    }
    if (created > 0)
        await batch.commit();
    await writeAuditLog("dues_created", userId, String(year), { year, created, skipped });
    return { created, skipped };
});
exports.listDues = functions.https.onCall(async (data, context) => {
    const { userId, userData } = await validateSessionAndGetUser(context.rawRequest?.headers?.authorization);
    requirePermission(userData, "subscriptions");
    const { year, memberId, groupId, type, status } = data;
    let q = db.collection("dues").orderBy("created_at", "desc");
    if (year)
        q = q.where("year", "==", year);
    if (memberId)
        q = q.where("member_id", "==", memberId);
    if (groupId)
        q = q.where("group_id", "==", groupId);
    if (type)
        q = q.where("type", "==", type);
    if (status)
        q = q.where("status", "==", status);
    if (userData.role === "رئيس المجموعة" && userData.group_id) {
        q = q.where("group_id", "==", userData.group_id);
    }
    const snap = await q.get();
    let dues = snap.docs.map((doc) => {
        const data = doc.data();
        return {
            id: doc.id,
            memberId: data.member_id,
            memberName: data.member_name,
            nationalId: data.national_id,
            groupId: data.group_id,
            groupName: data.group_name,
            year: data.year,
            type: data.type,
            monthKey: data.month_key,
            amountDue: fromHalalas(data.amount_due_halalas ?? 0),
            amountPaid: fromHalalas(data.amount_paid_halalas ?? 0),
            amountRemaining: fromHalalas(data.amount_remaining_halalas ?? 0),
            amountDueHalalas: data.amount_due_halalas ?? 0,
            amountPaidHalalas: data.amount_paid_halalas ?? 0,
            amountRemainingHalalas: data.amount_remaining_halalas ?? 0,
            status: data.status,
            createdAt: data.created_at?.toDate?.()?.toISOString() ?? '',
            updatedAt: data.updated_at?.toDate?.()?.toISOString() ?? '',
        };
    });
    // Apply in-memory filters
    if (year && memberId)
        dues = dues.filter((d) => d.year === year && d.memberId === memberId);
    if (year && groupId)
        dues = dues.filter((d) => d.year === year && d.groupId === groupId);
    if (memberId && type)
        dues = dues.filter((d) => d.memberId === memberId && d.type === type);
    return dues;
});
// ============================================================
// REPORTS API (Data aggregation for reports)
// ============================================================
exports.getReportData = functions.https.onCall(async (data, context) => {
    const { userId, userData } = await validateSessionAndGetUser(context.rawRequest?.headers?.authorization);
    requirePermission(userData, "reports");
    const { reportType, year, groupId, memberId, fromDate, toDate, statusFilter, operationType } = data;
    const isGroupLeader = userData.role === "رئيس المجموعة" && userData.group_id;
    // This is a complex aggregation - return raw data for frontend to process
    // For now, return the data needed for each report type
    const results = {};
    // Fetch required collections
    const [membersSnap, paymentsSnap, expensesSnap, qittatSnap, marriageAidsSnap, yearConfigsSnap, groupsSnap, duesSnap, subscriptionsSnap] = await Promise.all([
        db.collection("members").get(),
        db.collection("payments").get(),
        db.collection("expenses").get(),
        db.collection("qittat").get(),
        db.collection("marriage_aids").get(),
        db.collection("year_configs").get(),
        db.collection("groups").get(),
        db.collection("dues").get(),
        db.collection("member_subscriptions").get(),
    ]);
    const members = membersSnap.docs.map(toMember);
    const payments = paymentsSnap.docs.map(toPayment);
    const expenses = expensesSnap.docs.map(toExpense);
    const yearConfigs = yearConfigsSnap.docs.map(toYearConfig);
    const groups = groupsSnap.docs.map(toGroup);
    // Filter based on permissions
    const scopedMembers = isGroupLeader ? members.filter(m => m.groupId === userData.group_id) : members;
    const scopedPayments = isGroupLeader ? payments.filter(p => scopedMembers.some(m => m.id === p.memberId)) : payments;
    const scopedExpenses = isGroupLeader ? [] : expenses;
    const scopedQittat = isGroupLeader ? [] : qittatSnap.docs.map(doc => {
        const data = doc.data();
        return { id: doc.id, ...data, totalAmount: fromHalalas(data.total_amount_halalas) };
    });
    const scopedMarriageAids = isGroupLeader ? [] : marriageAidsSnap.docs.map(doc => {
        const data = doc.data();
        return { id: doc.id, ...data, amount: fromHalalas(data.amount_halalas) };
    });
    const scopedDues = isGroupLeader ? duesSnap.docs.filter(d => d.data().group_id === userData.group_id).map(doc => {
        const data = doc.data();
        return { id: doc.id, ...data, amountDue: fromHalalas(data.amount_due_halalas), amountPaid: fromHalalas(data.amount_paid_halalas), amountRemaining: fromHalalas(data.amount_remaining_halalas) };
    }) : duesSnap.docs.map(doc => {
        const data = doc.data();
        return { id: doc.id, ...data, amountDue: fromHalalas(data.amount_due_halalas), amountPaid: fromHalalas(data.amount_paid_halalas), amountRemaining: fromHalalas(data.amount_remaining_halalas) };
    });
    return {
        members: scopedMembers,
        payments: scopedPayments,
        expenses: scopedExpenses,
        qittat: scopedQittat,
        marriageAids: scopedMarriageAids,
        yearConfigs,
        groups,
        dues: scopedDues,
    };
});
// ============================================================
// USERS API
// ============================================================
exports.listUsers = functions.https.onCall(async (data, context) => {
    const { userId, userData } = await validateSessionAndGetUser(context.rawRequest?.headers?.authorization);
    requirePermission(userData, "users");
    const usersSnap = await db.collection("system_users").orderBy("created_at", "desc").get();
    return usersSnap.docs.map(doc => {
        const data = doc.data();
        return {
            id: doc.id,
            name: data.name,
            username: data.username,
            role: data.role,
            groupId: data.group_id,
            groupName: data.group_name,
            permissions: data.permissions || [],
            status: data.status,
            createdAt: data.created_at?.toDate?.()?.toISOString().split('T')[0] ?? '',
        };
    });
});
// Initialize user passwords (admin only)
exports.initializeUserPasswords = functions.https.onCall(async (data, context) => {
    const { userId, userData } = await validateSessionAndGetUser(context.rawRequest?.headers?.authorization);
    requirePermission(userData, "users");
    const { defaultPassword = 'password123' } = data;
    try {
        const usersRef = db.collection('system_users');
        const snap = await usersRef.get();
        if (snap.empty) {
            return { ok: true, updated: 0, message: 'No users found' };
        }
        // Hash password using Node.js crypto
        const crypto = require('crypto');
        const hash = crypto.createHash('sha256').update(defaultPassword + 'supervision-fund-salt-2024').digest('hex');
        const batch = db.batch();
        let count = 0;
        for (const doc of snap.docs) {
            const data = doc.data();
            if (!data.password_hash) {
                batch.update(doc.ref, { password_hash: hash, updated_at: admin.firestore.FieldValue.serverTimestamp() });
                count++;
            }
        }
        if (count > 0) {
            await batch.commit();
        }
        await writeAuditLog("initialize_passwords", userId, null, { updatedCount: count, defaultPassword: '***' });
        return { ok: true, updated: count, message: `Initialized passwords for ${count} user(s)` };
    }
    catch (error) {
        console.error('Initialize passwords error:', error);
        return { ok: false, updated: 0, error: 'Failed to initialize passwords' };
    }
});
//# sourceMappingURL=dataOperations.js.map