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
exports.syncCustomClaims = exports.bootstrapFirstAdmin = exports.disableSystemUser = exports.updateSystemUser = exports.createSystemUser = void 0;
const functions = __importStar(require("firebase-functions"));
const admin = __importStar(require("firebase-admin"));
const db = admin.firestore();
const auth = admin.auth();
const VALID_PERMISSIONS = [
    "dashboard", "members", "groups", "subscriptions", "payments",
    "overdue", "qittat", "marriage-aid", "expenses", "reports",
    "users", "settings"
];
function validatePermissions(permissions) {
    return permissions.filter(p => VALID_PERMISSIONS.includes(p));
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
async function validateGroupId(groupId) {
    if (!groupId)
        return true;
    const groupDoc = await db.collection("groups").doc(groupId).get();
    return groupDoc.exists;
}
// ============================================================
// 1. Create System User - Creates Firebase Auth user + Firestore doc + Custom Claims
// ============================================================
exports.createSystemUser = functions.https.onCall(async (data, context) => {
    if (!context.auth?.token?.role || context.auth.token.role !== "مدير الصندوق") {
        throwError("permission-denied", "Only fund manager can create system users");
    }
    const { name, username, password, role, groupId, groupName, permissions, status, } = data;
    if (!name || !username || !password || !role) {
        throwError("invalid-argument", "جميع الحقول مطلوبة.");
    }
    if (password.length < 8) {
        throwError("invalid-argument", "كلمة المرور يجب أن تكون 8 أحرف على الأقل.");
    }
    const validRoles = ["مدير الصندوق", "رئيس المجموعة", "مسؤول القطات"];
    if (!validRoles.includes(role)) {
        throwError("invalid-argument", "دور غير صالح.");
    }
    if (role !== "مدير الصندوق") {
        if (!groupId) {
            throwError("invalid-argument", "معرف المجموعة مطلوب لهذا الدور.");
        }
        const groupExists = await validateGroupId(groupId);
        if (!groupExists) {
            throwError("invalid-argument", "المجموعة المحددة غير موجودة.");
        }
    }
    const validatedPermissions = validatePermissions(permissions || []);
    const wantsQitta = validatedPermissions.includes("qittat") || role === "مسؤول القطات";
    if (wantsQitta) {
        const existingQittaSnapshot = await db.collection("system_users")
            .where("status", "==", "نشط")
            .get();
        const otherQittaManagers = existingQittaSnapshot.docs.filter(doc => {
            const data = doc.data();
            return (data.permissions || []).includes("qittat") || data.role === "مسؤول القطات";
        });
        if (otherQittaManagers.length > 0) {
            const previousManager = otherQittaManagers[0];
            const prevData = previousManager.data();
            const prevPermissions = (prevData.permissions || []).filter((p) => p !== "qittat");
            await db.collection("system_users").doc(previousManager.id).update({
                permissions: prevPermissions.length > 0 ? prevPermissions : ["dashboard"],
                updated_at: admin.firestore.FieldValue.serverTimestamp(),
            });
            await writeAuditLog("qitta_permission_revoked", context.auth?.uid ?? null, previousManager.id, {
                reason: "exclusivity_enforced",
                newQittaHolder: username.trim().toLowerCase(),
                previousPermissions: prevData.permissions,
            });
        }
    }
    try {
        const existingUser = await db
            .collection("system_users")
            .where("username", "==", username.trim().toLowerCase())
            .limit(1)
            .get();
        if (!existingUser.empty) {
            throwError("already-exists", "اسم المستخدم مسجل مسبقاً.");
        }
        const email = `${username.trim().toLowerCase()}@supervision-fund.local`;
        try {
            await auth.getUserByEmail(email);
            throwError("already-exists", "اسم المستخدم مسجل مسبقاً.");
        }
        catch (authError) {
            if (authError.code !== "auth/user-not-found") {
                throw authError;
            }
        }
        let userRecord = null;
        try {
            userRecord = await auth.createUser({
                email,
                password,
                displayName: name,
                disabled: status === "معطل",
                emailVerified: true,
            });
            const userData = {
                name: name.trim(),
                username: username.trim().toLowerCase(),
                role,
                group_id: role === "مدير الصندوق" ? null : groupId || null,
                group_name: groupName,
                permissions: validatedPermissions,
                status,
                created_at: admin.firestore.FieldValue.serverTimestamp(),
                firebase_uid: userRecord.uid,
            };
            await db.collection("system_users").doc(userRecord.uid).set(userData);
            const claims = {
                role: userData.role,
                group_id: userData.group_id,
                permissions: userData.permissions,
                status: userData.status,
            };
            await auth.setCustomUserClaims(userRecord.uid, claims);
            console.info(`Created system user: ${userRecord.uid} (${username})`);
            await writeAuditLog("user_created", context.auth?.uid ?? null, userRecord.uid, {
                username: username.trim().toLowerCase(),
                role,
                groupId: role === "مدير الصندوق" ? null : groupId,
                groupName,
                permissions: validatedPermissions,
                status,
            });
            return {
                success: true,
                userId: userRecord.uid,
                message: "تم إنشاء المستخدم بنجاح.",
            };
        }
        catch (firestoreError) {
            if (userRecord?.uid) {
                try {
                    await auth.deleteUser(userRecord.uid);
                    console.warn(`Cleaned up orphaned Auth user ${userRecord.uid} after Firestore failure`);
                }
                catch (cleanupError) {
                    console.error(`Failed to cleanup orphaned Auth user ${userRecord.uid}:`, cleanupError);
                }
            }
            throw firestoreError;
        }
    }
    catch (error) {
        if (error instanceof functions.https.HttpsError) {
            throw error;
        }
        console.error("Create user error:", error);
        throwError("internal", "فشل إنشاء المستخدم. يرجى المحاولة مرة أخرى.");
    }
});
// ============================================================
// 2. Update System User - Updates Firebase Auth + Firestore + Custom Claims
// ============================================================
exports.updateSystemUser = functions.https.onCall(async (data, context) => {
    if (!context.auth?.token?.role || context.auth.token.role !== "مدير الصندوق") {
        throwError("permission-denied", "Only fund manager can update system users");
    }
    const { userId, ...updateData } = data;
    if (!userId) {
        throwError("invalid-argument", "معرف المستخدم مطلوب.");
    }
    if (context.auth.uid === userId) {
        if (updateData.role !== undefined || updateData.status !== undefined || updateData.permissions !== undefined) {
            throwError("permission-denied", "لا يمكنك تعديل دورك أو حالتك أو صلاحياتك بنفسك.");
        }
    }
    try {
        const userRef = db.collection("system_users").doc(userId);
        const userSnap = await userRef.get();
        if (!userSnap.exists) {
            throwError("not-found", "المستخدم غير موجود.");
        }
        const currentData = userSnap.data();
        const updateFields = {
            updated_at: admin.firestore.FieldValue.serverTimestamp(),
        };
        const authUpdates = [];
        let authUpdateFailed = false;
        let authError = null;
        if (updateData.name !== undefined)
            updateFields.name = updateData.name.trim();
        if (updateData.username !== undefined) {
            const newUsername = updateData.username.trim().toLowerCase();
            if (newUsername !== currentData.username) {
                const existing = await db
                    .collection("system_users")
                    .where("username", "==", newUsername)
                    .limit(1)
                    .get();
                if (!existing.empty) {
                    throwError("already-exists", "اسم المستخدم مستخدم من حساب آخر.");
                }
                updateFields.username = newUsername;
                const newEmail = `${newUsername}@supervision-fund.local`;
                try {
                    authUpdates.push({ field: "email", previousValue: currentData.username });
                    await auth.updateUser(userId, { email: newEmail });
                }
                catch (e) {
                    authUpdateFailed = true;
                    authError = e;
                }
            }
        }
        if (updateData.role !== undefined) {
            const validRoles = ["مدير الصندوق", "رئيس المجموعة", "مسؤول القطات"];
            if (!validRoles.includes(updateData.role)) {
                throwError("invalid-argument", "دور غير صالح.");
            }
            updateFields.role = updateData.role;
        }
        if (updateData.groupId !== undefined) {
            const targetRole = updateData.role !== undefined ? updateData.role : currentData.role;
            if (targetRole !== "مدير الصندوق") {
                if (!updateData.groupId) {
                    throwError("invalid-argument", "معرف المجموعة مطلوب لهذا الدور.");
                }
                const groupExists = await validateGroupId(updateData.groupId);
                if (!groupExists) {
                    throwError("invalid-argument", "المجموعة المحددة غير موجودة.");
                }
            }
            updateFields.group_id = targetRole === "مدير الصندوق" ? null : updateData.groupId;
        }
        if (updateData.groupName !== undefined)
            updateFields.group_name = updateData.groupName;
        if (updateData.permissions !== undefined) {
            updateFields.permissions = validatePermissions(updateData.permissions);
        }
        if (updateData.status !== undefined) {
            updateFields.status = updateData.status;
            try {
                authUpdates.push({ field: "disabled", previousValue: currentData.status });
                await auth.updateUser(userId, { disabled: updateData.status === "معطل" });
            }
            catch (e) {
                authUpdateFailed = true;
                authError = e;
            }
        }
        if (updateData.password !== undefined) {
            if (updateData.password.length < 8) {
                throwError("invalid-argument", "كلمة المرور يجب أن تكون 8 أحرف على الأقل.");
            }
            try {
                authUpdates.push({ field: "password", previousValue: null });
                await auth.updateUser(userId, { password: updateData.password });
            }
            catch (e) {
                authUpdateFailed = true;
                authError = e;
            }
        }
        if (updateData.role !== undefined && updateData.role === "مدير الصندوق") {
            updateFields.group_id = null;
        }
        if (updateFields.permissions !== undefined || updateFields.role !== undefined) {
            const targetRole = updateFields.role ?? currentData.role;
            const targetPermissions = updateFields.permissions ?? currentData.permissions;
            const wantsQitta = (targetPermissions || []).includes("qittat") || targetRole === "مسؤول القطات";
            if (wantsQitta) {
                const existingQittaSnapshot = await db.collection("system_users")
                    .where("status", "==", "نشط")
                    .get();
                const otherQittaManagers = existingQittaSnapshot.docs.filter(doc => {
                    if (doc.id === userId)
                        return false;
                    const data = doc.data();
                    return (data.permissions || []).includes("qittat") || data.role === "مسؤول القطات";
                });
                if (otherQittaManagers.length > 0) {
                    const previousManager = otherQittaManagers[0];
                    const prevData = previousManager.data();
                    const prevPermissions = (prevData.permissions || []).filter((p) => p !== "qittat");
                    await db.collection("system_users").doc(previousManager.id).update({
                        permissions: prevPermissions.length > 0 ? prevPermissions : ["dashboard"],
                        updated_at: admin.firestore.FieldValue.serverTimestamp(),
                    });
                    await writeAuditLog("qitta_permission_revoked", context.auth?.uid ?? null, previousManager.id, {
                        reason: "exclusivity_enforced_on_update",
                        newQittaHolderId: userId,
                        previousPermissions: prevData.permissions,
                    });
                }
            }
        }
        await db.runTransaction(async (transaction) => {
            transaction.update(userRef, updateFields);
        });
        const criticalFieldsChanged = (updateFields.role !== undefined ||
            updateFields.permissions !== undefined ||
            updateFields.status !== undefined);
        if (criticalFieldsChanged) {
            try {
                await auth.revokeRefreshTokens(userId);
                console.info(`Revoked refresh tokens for user ${userId} due to critical field change`);
                const newClaims = {
                    role: updateFields.role ?? currentData.role,
                    group_id: updateFields.group_id ?? currentData.group_id,
                    permissions: updateFields.permissions ?? currentData.permissions,
                    status: updateFields.status ?? currentData.status,
                };
                await auth.setCustomUserClaims(userId, newClaims);
            }
            catch (revokeError) {
                console.error(`Failed to revoke refresh tokens/set claims for user ${userId}:`, revokeError);
            }
        }
        if (authUpdateFailed && authError) {
            console.error(`Auth update failed for user ${userId}, Firestore updated. Attempting rollback...`, authError);
            for (const update of authUpdates.reverse()) {
                try {
                    if (update.field === "email") {
                        const oldEmail = `${update.previousValue}@supervision-fund.local`;
                        await auth.updateUser(userId, { email: oldEmail });
                    }
                    else if (update.field === "disabled") {
                        await auth.updateUser(userId, { disabled: update.previousValue === "معطل" });
                    }
                }
                catch (rollbackError) {
                    console.error(`Rollback failed for ${update.field} on user ${userId}:`, rollbackError);
                }
            }
            throwError("internal", "تم تحديث بيانات المستخدم لكن حدث خطأ في مزامنة المصادقة. يرجى مراجعة السجلات.");
        }
        console.info(`Updated system user: ${userId}`);
        await writeAuditLog("user_updated", context.auth?.uid ?? null, userId, {
            changedFields: Object.keys(updateFields).filter(k => k !== "updated_at"),
            username: updateFields.username ?? currentData.username,
            role: updateFields.role ?? currentData.role,
            permissions: updateFields.permissions ?? currentData.permissions,
            status: updateFields.status ?? currentData.status,
        });
        return { success: true, message: "تم تحديث المستخدم بنجاح." };
    }
    catch (error) {
        if (error instanceof functions.https.HttpsError) {
            throw error;
        }
        console.error("Update user error:", error);
        throwError("internal", "فشل تحديث المستخدم. يرجى المحاولة مرة أخرى.");
    }
});
// ============================================================
// 3. Disable System User - Disables Firebase Auth + Updates Firestore
// ============================================================
exports.disableSystemUser = functions.https.onCall(async (data, context) => {
    if (!context.auth?.token?.role || context.auth.token.role !== "مدير الصندوق") {
        throwError("permission-denied", "Only fund manager can disable system users");
    }
    const { userId } = data;
    if (!userId) {
        throwError("invalid-argument", "معرف المستخدم مطلوب.");
    }
    if (context.auth.uid === userId) {
        throwError("permission-denied", "لا يمكنك تعطيل حسابك الخاص.");
    }
    try {
        const userRef = db.collection("system_users").doc(userId);
        const userSnap = await userRef.get();
        if (!userSnap.exists) {
            throwError("not-found", "المستخدم غير موجود.");
        }
        const currentData = userSnap.data();
        await userRef.update({
            status: "معطل",
            updated_at: admin.firestore.FieldValue.serverTimestamp(),
        });
        await auth.updateUser(userId, { disabled: true });
        await auth.revokeRefreshTokens(userId);
        console.info(`Disabled system user: ${userId} (Firestore updated first for immediate Security Rules enforcement)`);
        await writeAuditLog("user_disabled", context.auth?.uid ?? null, userId, {
            previousStatus: currentData.status,
            username: currentData.username,
            role: currentData.role,
        });
        return { success: true, message: "تم تعطيل المستخدم بنجاح. سيُطلب منه تسجيل الدخول مجدداً عند المحاولة القادمة." };
    }
    catch (error) {
        console.error("Disable user error:", error);
        throwError("internal", "فشل تعطيل المستخدم. يرجى المحاولة مرة أخرى.");
    }
});
// ============================================================
// 4. Bootstrap First Admin - Creates the first Fund Manager (no auth required, one-time use)
// ============================================================
exports.bootstrapFirstAdmin = functions.https.onCall(async (data, context) => {
    const { bootstrapToken, name, username, password } = data;
    const expectedToken = process.env.BOOTSTRAP_TOKEN || "supervision-fund-bootstrap-2026";
    if (bootstrapToken !== expectedToken) {
        throwError("permission-denied", "Invalid bootstrap token");
    }
    const existingManagers = await db.collection("system_users")
        .where("role", "==", "مدير الصندوق")
        .where("status", "==", "نشط")
        .limit(1)
        .get();
    if (!existingManagers.empty) {
        throwError("failed-precondition", "Fund manager already exists");
    }
    if (!name || !username || !password) {
        throwError("invalid-argument", "جميع الحقول مطلوبة.");
    }
    if (password.length < 8) {
        throwError("invalid-argument", "كلمة المرور يجب أن تكون 8 أحرف على الأقل.");
    }
    const email = `${username.trim().toLowerCase()}@supervision-fund.local`;
    try {
        await auth.getUserByEmail(email);
        throwError("already-exists", "اسم المستخدم مسجل مسبقاً.");
    }
    catch (authError) {
        if (authError.code !== "auth/user-not-found") {
            throw authError;
        }
    }
    const userRecord = await auth.createUser({
        email,
        password,
        displayName: name,
        disabled: false,
        emailVerified: true,
    });
    const userData = {
        name: name.trim(),
        username: username.trim().toLowerCase(),
        role: "مدير الصندوق",
        group_id: null,
        group_name: "",
        permissions: VALID_PERMISSIONS,
        status: "نشط",
        created_at: admin.firestore.FieldValue.serverTimestamp(),
        firebase_uid: userRecord.uid,
    };
    await db.collection("system_users").doc(userRecord.uid).set(userData);
    const claims = {
        role: "مدير الصندوق",
        group_id: null,
        permissions: VALID_PERMISSIONS,
        status: "نشط",
    };
    await auth.setCustomUserClaims(userRecord.uid, claims);
    console.info(`Bootstrapped first admin: ${userRecord.uid} (${username})`);
    await writeAuditLog("bootstrap_admin", null, userRecord.uid, {
        username: username.trim().toLowerCase(),
        name: name.trim(),
    });
    return {
        success: true,
        userId: userRecord.uid,
        message: "تم إنشاء مدير الصندوق الأول بنجاح.",
    };
});
// ============================================================
// 5. Sync Custom Claims - Trigger on system_users document write
// ============================================================
exports.syncCustomClaims = functions.firestore
    .document("system_users/{uid}")
    .onWrite(async (change, context) => {
    const uid = context.params.uid;
    const newData = change.after.exists ? change.after.data() : null;
    const oldData = change.before.exists ? change.before.data() : null;
    if (!newData) {
        await auth.setCustomUserClaims(uid, {});
        console.log(`Removed custom claims for user ${uid}`);
        return;
    }
    const relevantFields = ["role", "group_id", "permissions", "status"];
    const hasChanges = relevantFields.some((field) => newData[field] !== oldData?.[field]);
    if (!hasChanges) {
        console.log(`No relevant changes for user ${uid}, skipping claims sync`);
        return;
    }
    const claims = {
        role: newData.role || "عضو",
        group_id: newData.group_id || null,
        permissions: newData.permissions || [],
        status: newData.status || "نشط",
    };
    try {
        await auth.setCustomUserClaims(uid, claims);
        console.log(`Synced custom claims for user ${uid}:`, claims);
    }
    catch (error) {
        console.error(`Failed to set custom claims for user ${uid}:`, error);
        throw error;
    }
});
//# sourceMappingURL=userManagement.js.map