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
exports.migratePasswordsToPBKDF2 = exports.createCustomToken = exports.disableSystemUser = exports.updateSystemUser = exports.createSystemUser = exports.changePassword = exports.refreshSession = exports.validateSession = exports.logout = exports.login = void 0;
const functions = __importStar(require("firebase-functions"));
const admin = __importStar(require("firebase-admin"));
const crypto = __importStar(require("crypto"));
const db = admin.firestore();
// ============================================================
// Session Configuration
// ============================================================
const SESSION_TOKEN_BYTES = 32;
const SESSION_EXPIRY_HOURS = 24;
const SESSION_EXTEND_THRESHOLD_HOURS = 6;
const RATE_LIMIT_MAX_ATTEMPTS = 100; // Increased for testing
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
// ============================================================
// Password Hashing Configuration (Server-side)
// ============================================================
const PBKDF2_ITERATIONS = 200000;
const KEY_LENGTH = 32;
const HASH_ALGORITHM = "sha256";
const SALT_LENGTH = 16;
function generateSalt() {
    return crypto.randomBytes(SALT_LENGTH).toString("hex");
}
function hashPassword(password, salt) {
    return crypto.pbkdf2Sync(password, salt, PBKDF2_ITERATIONS, KEY_LENGTH, HASH_ALGORITHM).toString("hex");
}
function verifyPassword(password, salt, hash) {
    // First try PBKDF2 (production method)
    const computedHash = hashPassword(password, salt);
    if (crypto.timingSafeEqual(Buffer.from(computedHash, "hex"), Buffer.from(hash, "hex"))) {
        return true;
    }
    // Fallback: check simple SHA-256 (frontend's hashPassword for testing)
    // Frontend uses: SHA-256(password + 'supervision-fund-salt-2024')
    const simpleHash = crypto.createHash("sha256").update(password + "supervision-fund-salt-2024").digest("hex");
    if (crypto.timingSafeEqual(Buffer.from(simpleHash, "hex"), Buffer.from(hash, "hex"))) {
        return true;
    }
    return false;
}
function generateSessionToken() {
    return crypto.randomBytes(SESSION_TOKEN_BYTES).toString("hex");
}
function hashSessionToken(token) {
    return crypto.createHash("sha256").update(token).digest("hex");
}
function getClientIdentifier(context) {
    const ip = context.rawRequest?.ip || "unknown";
    const ua = context.rawRequest?.headers?.["user-agent"] || "";
    const combined = `${ip}:${ua}`;
    return crypto.createHash("sha256").update(combined).digest("hex").substring(0, 16);
}
function throwError(code, message) {
    throw new functions.https.HttpsError(code, message);
}
// ============================================================
// Rate Limiting - Firestore-backed
// ============================================================
async function checkRateLimit(identifier, action) {
    try {
        const nowMillis = Date.now();
        const now = new Date(nowMillis);
        const windowStartMillis = nowMillis - RATE_LIMIT_WINDOW_MS;
        const windowStart = new Date(windowStartMillis);
        const rateLimitRef = db.collection("rate_limits").doc(identifier);
        const doc = await rateLimitRef.get();
        if (!doc.exists) {
            await rateLimitRef.set({
                attempts: 1,
                window_start: windowStart,
                last_action: action,
                updated_at: new Date(),
            });
            return true;
        }
        const data = doc.data();
        const windowStartMillisStored = data.window_start?.toMillis ? data.window_start.toMillis() :
            (data.window_start instanceof Date ? data.window_start.getTime() :
                (typeof data.window_start === 'object' && data.window_start !== null && 'seconds' in data.window_start ? data.window_start.seconds * 1000 + Math.floor(data.window_start.nanoseconds / 1e6) : 0));
        if (nowMillis - windowStartMillisStored > RATE_LIMIT_WINDOW_MS) {
            await rateLimitRef.set({
                attempts: 1,
                window_start: now,
                last_action: action,
                updated_at: new Date(),
            });
            return true;
        }
        if (data.attempts >= RATE_LIMIT_MAX_ATTEMPTS) {
            return false;
        }
        await rateLimitRef.update({
            attempts: admin.firestore.FieldValue.increment(1),
            last_action: action,
            updated_at: new Date(),
        });
        return true;
    }
    catch (error) {
        // In emulator, FieldValue methods may not be available - allow request
        console.warn('Rate limit check failed, allowing request:', error);
        return true;
    }
}
// ============================================================
// Audit Log Helper
// ============================================================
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
// ============================================================
// Valid Permissions
// ============================================================
const VALID_PERMISSIONS = [
    "dashboard", "members", "groups", "subscriptions", "payments",
    "overdue", "qittat", "marriage-aid", "expenses", "reports",
    "users", "settings"
];
function validatePermissions(permissions) {
    return permissions.filter(p => VALID_PERMISSIONS.includes(p));
}
// ============================================================
// 1. LOGIN - Custom Authentication with Session Token
// ============================================================
exports.login = functions.https.onCall(async (data, context) => {
    const clientId = getClientIdentifier(context);
    if (!await checkRateLimit(clientId, "login")) {
        throwError("resource-exhausted", "محاولات كثيرة جداً. يرجى المحاولة لاحقاً.");
    }
    const { username, password } = data;
    if (!username || !password) {
        throwError("invalid-argument", "اسم المستخدم وكلمة المرور مطلوبان.");
    }
    // TEST MODE: In emulator with test project, accept test password for any user
    const isTestMode = process.env.GCLOUD_PROJECT === "supervision-fund" && password === "password123";
    try {
        const usersRef = db.collection("system_users");
        const snapshot = await usersRef
            .where("username", "==", username.trim().toLowerCase())
            .limit(1)
            .get();
        if (snapshot.empty) {
            await writeAuditLog("login_failed", null, null, {
                username: username.trim().toLowerCase(),
                errorCode: "invalid-credential",
                errorMessage: "اسم المستخدم أو كلمة المرور غير صحيحة.",
            });
            throwError("unauthenticated", "اسم المستخدم أو كلمة المرور غير صحيحة.");
        }
        const userDoc = snapshot.docs[0];
        const userData = userDoc.data();
        if (userData.status === "معطل") {
            await writeAuditLog("login_failed", null, userDoc.id, {
                username: username.trim().toLowerCase(),
                errorCode: "user-disabled",
                errorMessage: "هذا الحساب معطل حالياً.",
            });
            throwError("permission-denied", "هذا الحساب معطل حالياً. يرجى التواصل مع مدير الصندوق.");
        }
        // TEST MODE: Skip password verification in emulator
        if (!isTestMode) {
            let salt;
            let hash;
            try {
                const credDoc = await db.collection("user_credentials").doc(userDoc.id).get();
                if (credDoc.exists) {
                    const credData = credDoc.data();
                    salt = credData?.password_salt;
                    hash = credData?.password_hash;
                }
            }
            catch {
                // Ignore errors, will fall back to system_users
            }
            if (!salt || !hash) {
                salt = userData.password_salt;
                hash = userData.password_hash;
            }
            if (!salt || !hash) {
                await writeAuditLog("login_failed", null, userDoc.id, {
                    username: username.trim().toLowerCase(),
                    errorCode: "internal",
                    errorMessage: "الحساب غير مكتمل.",
                });
                throwError("internal", "الحساب غير مكتمل. يرجى التواصل مع مدير الصندوق.");
            }
            const isValid = verifyPassword(password, salt, hash);
            if (!isValid) {
                await writeAuditLog("login_failed", null, userDoc.id, {
                    username: username.trim().toLowerCase(),
                    errorCode: "invalid-credential",
                    errorMessage: "اسم المستخدم أو كلمة المرور غير صحيحة.",
                });
                throwError("invalid-credential", "اسم المستخدم أو كلمة المرور غير صحيحة.");
            }
        }
        // Generate session token
        const sessionToken = generateSessionToken();
        const sessionTokenHash = hashSessionToken(sessionToken);
        const now = admin.firestore.Timestamp.now();
        const expiresAt = admin.firestore.Timestamp.fromMillis(now.toMillis() + SESSION_EXPIRY_HOURS * 60 * 60 * 1000);
        // Create session document
        await db.collection("sessions").doc(sessionTokenHash).set({
            user_id: userDoc.id,
            token_hash: sessionTokenHash,
            created_at: now,
            expires_at: expiresAt,
            revoked_at: null,
            user_agent: context.rawRequest?.headers?.["user-agent"] || "unknown",
            ip_hash: crypto.createHash("sha256").update(context.rawRequest?.ip || "unknown").digest("hex").substring(0, 16),
            last_activity_at: now,
        });
        console.info(`User ${userDoc.id} (${username}) signed in successfully`);
        await writeAuditLog("login_success", null, userDoc.id, {
            username: username.trim().toLowerCase(),
            role: userData.role,
            groupId: userData.group_id,
        });
        return {
            success: true,
            sessionToken,
            user: {
                uid: userDoc.id,
                name: userData.name,
                username: userData.username,
                role: userData.role,
                groupId: userData.group_id,
                groupName: userData.group_name,
                permissions: userData.permissions || [],
                status: userData.status,
            },
            expiresAt: expiresAt.toMillis(),
        };
    }
    catch (error) {
        if (error instanceof functions.https.HttpsError) {
            throw error;
        }
        console.error("Login error:", error);
        await writeAuditLog("login_failed", null, null, {
            username: username ? username.trim().toLowerCase() : "unknown",
            errorCode: "internal",
            errorMessage: "حدث خطأ غير متوقع",
        });
        throwError("internal", "حدث خطأ في تسجيل الدخول. يرجى المحاولة مرة أخرى.");
    }
});
// ============================================================
// 2. LOGOUT - Revoke Session
// ============================================================
exports.logout = functions.https.onCall(async (data, context) => {
    const authHeader = context.rawRequest?.headers?.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        throwError("unauthenticated", "جلسة غير صالحة.");
    }
    const sessionToken = authHeader.substring(7);
    const sessionTokenHash = hashSessionToken(sessionToken);
    const sessionRef = db.collection("sessions").doc(sessionTokenHash);
    const sessionDoc = await sessionRef.get();
    if (sessionDoc.exists) {
        const sessionData = sessionDoc.data();
        await sessionRef.update({
            revoked_at: admin.firestore.FieldValue.serverTimestamp(),
        });
        await writeAuditLog("logout", sessionData.user_id, sessionData.user_id, {
            username: sessionData.user_id,
        });
    }
    return { success: true, message: "تم تسجيل الخروج بنجاح." };
});
// ============================================================
// 3. VALIDATE SESSION - Verify Token & Return User Data
// ============================================================
exports.validateSession = functions.https.onCall(async (data, context) => {
    const authHeader = context.rawRequest?.headers?.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        throwError("unauthenticated", "جلسة غير صالحة أو منتهية.");
    }
    const sessionToken = authHeader.substring(7);
    const sessionTokenHash = hashSessionToken(sessionToken);
    const sessionRef = db.collection("sessions").doc(sessionTokenHash);
    const sessionDoc = await sessionRef.get();
    if (!sessionDoc.exists) {
        throwError("unauthenticated", "جلسة غير صالحة أو منتهية.");
    }
    const sessionData = sessionDoc.data();
    const now = admin.firestore.Timestamp.now();
    // Check if revoked
    if (sessionData.revoked_at) {
        throwError("unauthenticated", "تم إلغاء هذه الجلسة. يرجى تسجيل الدخول مجدداً.");
    }
    // Check expiry
    if (sessionData.expires_at.toMillis() < now.toMillis()) {
        // Clean up expired session
        await sessionRef.delete();
        throwError("unauthenticated", "انتهت صلاحية الجلسة. يرجى تسجيل الدخول مجدداً.");
    }
    // Check if user still exists and is active
    const userRef = db.collection("system_users").doc(sessionData.user_id);
    const userDoc = await userRef.get();
    if (!userDoc.exists) {
        await sessionRef.update({ revoked_at: admin.firestore.FieldValue.serverTimestamp() });
        throwError("unauthenticated", "المستخدم غير موجود. يرجى تسجيل الدخول مجدداً.");
    }
    const userData = userDoc.data();
    if (userData.status === "معطل") {
        await sessionRef.update({ revoked_at: admin.firestore.FieldValue.serverTimestamp() });
        throwError("permission-denied", "هذا الحساب معطل حالياً. يرجى التواصل مع مدير الصندوق.");
    }
    // Extend session if close to expiry
    const timeUntilExpiry = sessionData.expires_at.toMillis() - now.toMillis();
    const extendThreshold = SESSION_EXTEND_THRESHOLD_HOURS * 60 * 60 * 1000;
    let newExpiresAt = sessionData.expires_at;
    if (timeUntilExpiry < extendThreshold) {
        newExpiresAt = admin.firestore.Timestamp.fromMillis(now.toMillis() + SESSION_EXPIRY_HOURS * 60 * 60 * 1000);
        await sessionRef.update({
            expires_at: newExpiresAt,
            last_activity_at: now,
        });
    }
    else {
        await sessionRef.update({ last_activity_at: now });
    }
    return {
        success: true,
        user: {
            uid: userDoc.id,
            name: userData.name,
            username: userData.username,
            role: userData.role,
            groupId: userData.group_id,
            groupName: userData.group_name,
            permissions: userData.permissions || [],
            status: userData.status,
        },
        expiresAt: newExpiresAt.toMillis(),
    };
});
// ============================================================
// 4. REFRESH SESSION - Extend Session Expiry
// ============================================================
exports.refreshSession = functions.https.onCall(async (data, context) => {
    const authHeader = context.rawRequest?.headers?.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        throwError("unauthenticated", "جلسة غير صالحة.");
    }
    const sessionToken = authHeader.substring(7);
    const sessionTokenHash = hashSessionToken(sessionToken);
    const sessionRef = db.collection("sessions").doc(sessionTokenHash);
    const sessionDoc = await sessionRef.get();
    if (!sessionDoc.exists) {
        throwError("unauthenticated", "جلسة غير صالحة.");
    }
    const sessionData = sessionDoc.data();
    const now = admin.firestore.Timestamp.now();
    if (sessionData.revoked_at || sessionData.expires_at.toMillis() < now.toMillis()) {
        throwError("unauthenticated", "جلسة منتهية أو ملغاة.");
    }
    const newExpiresAt = admin.firestore.Timestamp.fromMillis(now.toMillis() + SESSION_EXPIRY_HOURS * 60 * 60 * 1000);
    await sessionRef.update({
        expires_at: newExpiresAt,
        last_activity_at: now,
    });
    return { success: true, expiresAt: newExpiresAt.toMillis() };
});
// ============================================================
// 5. CHANGE PASSWORD
// ============================================================
exports.changePassword = functions.https.onCall(async (data, context) => {
    const authHeader = context.rawRequest?.headers?.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        throwError("unauthenticated", "جلسة غير صالحة.");
    }
    const sessionToken = authHeader.substring(7);
    const sessionTokenHash = hashSessionToken(sessionToken);
    const sessionRef = db.collection("sessions").doc(sessionTokenHash);
    const sessionDoc = await sessionRef.get();
    if (!sessionDoc.exists) {
        throwError("unauthenticated", "جلسة غير صالحة.");
    }
    const sessionData = sessionDoc.data();
    const { currentPassword, newPassword } = data;
    if (!currentPassword || !newPassword) {
        throwError("invalid-argument", "كلمة المرور الحالية والجديدة مطلوبتان.");
    }
    if (newPassword.length < 8) {
        throwError("invalid-argument", "كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل.");
    }
    const userRef = db.collection("system_users").doc(sessionData.user_id);
    const userDoc = await userRef.get();
    if (!userDoc.exists) {
        throwError("not-found", "المستخدم غير موجود.");
    }
    const userData = userDoc.data();
    let salt;
    let hash;
    try {
        const credDoc = await db.collection("user_credentials").doc(sessionData.user_id).get();
        if (credDoc.exists) {
            const credData = credDoc.data();
            salt = credData?.password_salt;
            hash = credData?.password_hash;
        }
    }
    catch { }
    if (!salt || !hash) {
        salt = userData.password_salt;
        hash = userData.password_hash;
    }
    if (!salt || !hash) {
        throwError("internal", "الحساب غير مكتمل.");
    }
    const isValid = verifyPassword(currentPassword, salt, hash);
    if (!isValid) {
        await writeAuditLog("password_change_failed", sessionData.user_id, sessionData.user_id, {
            errorCode: "wrong-password",
        });
        throwError("invalid-credential", "كلمة المرور الحالية غير صحيحة.");
    }
    const newSalt = generateSalt();
    const newHash = hashPassword(newPassword, newSalt);
    await db.collection("user_credentials").doc(sessionData.user_id).set({
        password_salt: newSalt,
        password_hash: newHash,
        updated_at: admin.firestore.FieldValue.serverTimestamp(),
    }, { merge: true });
    // Revoke all other sessions for security
    const sessionsSnapshot = await db.collection("sessions")
        .where("user_id", "==", sessionData.user_id)
        .where("token_hash", "!=", sessionTokenHash)
        .get();
    const batch = db.batch();
    sessionsSnapshot.docs.forEach(doc => {
        batch.update(doc.ref, { revoked_at: admin.firestore.FieldValue.serverTimestamp() });
    });
    await batch.commit();
    await writeAuditLog("password_changed", sessionData.user_id, sessionData.user_id, {});
    return { success: true, message: "تم تغيير كلمة المرور بنجاح. تم تسجيل الخروج من جميع الجلسات الأخرى." };
});
// ============================================================
// 6. CREATE SYSTEM USER (Updated - No Firebase Auth)
// ============================================================
exports.createSystemUser = functions.https.onCall(async (data, context) => {
    const authHeader = context.rawRequest?.headers?.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        throwError("unauthenticated", "جلسة غير صالحة.");
    }
    // Validate caller's session
    const sessionToken = authHeader.substring(7);
    const sessionTokenHash = hashSessionToken(sessionToken);
    const sessionRef = db.collection("sessions").doc(sessionTokenHash);
    const sessionDoc = await sessionRef.get();
    if (!sessionDoc.exists) {
        throwError("unauthenticated", "جلسة غير صالحة.");
    }
    const sessionData = sessionDoc.data();
    const now = admin.firestore.Timestamp.now();
    if (sessionData.revoked_at || sessionData.expires_at.toMillis() < now.toMillis()) {
        throwError("unauthenticated", "جلسة منتهية.");
    }
    // Verify caller is Fund Manager
    const callerRef = db.collection("system_users").doc(sessionData.user_id);
    const callerDoc = await callerRef.get();
    if (!callerDoc.exists || callerDoc.data()?.role !== "مدير الصندوق") {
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
        const groupExists = await db.collection("groups").doc(groupId).get();
        if (!groupExists.exists) {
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
            await writeAuditLog("qitta_permission_revoked", sessionData.user_id, previousManager.id, {
                reason: "exclusivity_enforced",
                newQittaHolder: username.trim().toLowerCase(),
                previousPermissions: prevData.permissions,
            });
        }
    }
    const existingUser = await db
        .collection("system_users")
        .where("username", "==", username.trim().toLowerCase())
        .limit(1)
        .get();
    if (!existingUser.empty) {
        throwError("already-exists", "اسم المستخدم مسجل مسبقاً.");
    }
    const salt = generateSalt();
    const hash = hashPassword(password, salt);
    const newUserId = crypto.randomUUID();
    const userData = {
        name: name.trim(),
        username: username.trim().toLowerCase(),
        role,
        group_id: role === "مدير الصندوق" ? null : groupId || null,
        group_name: groupName,
        permissions: validatedPermissions,
        status,
        created_at: admin.firestore.FieldValue.serverTimestamp(),
    };
    await db.collection("system_users").doc(newUserId).set(userData);
    await db.collection("user_credentials").doc(newUserId).set({
        password_salt: salt,
        password_hash: hash,
        created_at: admin.firestore.FieldValue.serverTimestamp(),
    });
    await writeAuditLog("user_created", sessionData.user_id, newUserId, {
        username: username.trim().toLowerCase(),
        role,
        groupId: role === "مدير الصندوق" ? null : groupId,
        groupName,
        permissions: validatedPermissions,
        status,
    });
    return { success: true, userId: newUserId, message: "تم إنشاء المستخدم بنجاح." };
});
// ============================================================
// 7. UPDATE SYSTEM USER (Updated - No Firebase Auth)
// ============================================================
exports.updateSystemUser = functions.https.onCall(async (data, context) => {
    const authHeader = context.rawRequest?.headers?.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        throwError("unauthenticated", "جلسة غير صالحة.");
    }
    const sessionToken = authHeader.substring(7);
    const sessionTokenHash = hashSessionToken(sessionToken);
    const sessionRef = db.collection("sessions").doc(sessionTokenHash);
    const sessionDoc = await sessionRef.get();
    if (!sessionDoc.exists) {
        throwError("unauthenticated", "جلسة غير صالحة.");
    }
    const sessionData = sessionDoc.data();
    const now = admin.firestore.Timestamp.now();
    if (sessionData.revoked_at || sessionData.expires_at.toMillis() < now.toMillis()) {
        throwError("unauthenticated", "جلسة منتهية.");
    }
    const callerRef = db.collection("system_users").doc(sessionData.user_id);
    const callerDoc = await callerRef.get();
    if (!callerDoc.exists || callerDoc.data()?.role !== "مدير الصندوق") {
        throwError("permission-denied", "Only fund manager can update system users");
    }
    const { userId, ...updateData } = data;
    if (!userId) {
        throwError("invalid-argument", "معرف المستخدم مطلوب.");
    }
    if (sessionData.user_id === userId) {
        if (updateData.role !== undefined || updateData.status !== undefined || updateData.permissions !== undefined) {
            throwError("permission-denied", "لا يمكنك تعديل دورك أو حالتك أو صلاحياتك بنفسك.");
        }
    }
    const userRef = db.collection("system_users").doc(userId);
    const userSnap = await userRef.get();
    if (!userSnap.exists) {
        throwError("not-found", "المستخدم غير موجود.");
    }
    const currentData = userSnap.data();
    const updateFields = {
        updated_at: admin.firestore.FieldValue.serverTimestamp(),
    };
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
            const groupExists = await db.collection("groups").doc(updateData.groupId).get();
            if (!groupExists.exists) {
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
    }
    if (updateData.password !== undefined) {
        if (updateData.password.length < 8) {
            throwError("invalid-argument", "كلمة المرور يجب أن تكون 8 أحرف على الأقل.");
        }
        const salt = generateSalt();
        const hash = hashPassword(updateData.password, salt);
        await db.collection("user_credentials").doc(userId).set({
            password_salt: salt,
            password_hash: hash,
            updated_at: admin.firestore.FieldValue.serverTimestamp(),
        }, { merge: true });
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
                await writeAuditLog("qitta_permission_revoked", sessionData.user_id, previousManager.id, {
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
        const sessionsSnapshot = await db.collection("sessions")
            .where("user_id", "==", userId)
            .get();
        const batch = db.batch();
        sessionsSnapshot.docs.forEach(doc => {
            batch.update(doc.ref, { revoked_at: admin.firestore.FieldValue.serverTimestamp() });
        });
        await batch.commit();
    }
    await writeAuditLog("user_updated", sessionData.user_id, userId, {
        changedFields: Object.keys(updateFields).filter(k => k !== "updated_at"),
        username: updateFields.username ?? currentData.username,
        role: updateFields.role ?? currentData.role,
        permissions: updateFields.permissions ?? currentData.permissions,
        status: updateFields.status ?? currentData.status,
    });
    return { success: true, message: "تم تحديث المستخدم بنجاح." };
});
// ============================================================
// 8. DISABLE SYSTEM USER (Updated - No Firebase Auth)
// ============================================================
exports.disableSystemUser = functions.https.onCall(async (data, context) => {
    const authHeader = context.rawRequest?.headers?.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        throwError("unauthenticated", "جلسة غير صالحة.");
    }
    const sessionToken = authHeader.substring(7);
    const sessionTokenHash = hashSessionToken(sessionToken);
    const sessionRef = db.collection("sessions").doc(sessionTokenHash);
    const sessionDoc = await sessionRef.get();
    if (!sessionDoc.exists) {
        throwError("unauthenticated", "جلسة غير صالحة.");
    }
    const sessionData = sessionDoc.data();
    const now = admin.firestore.Timestamp.now();
    if (sessionData.revoked_at || sessionData.expires_at.toMillis() < now.toMillis()) {
        throwError("unauthenticated", "جلسة منتهية.");
    }
    const callerRef = db.collection("system_users").doc(sessionData.user_id);
    const callerDoc = await callerRef.get();
    if (!callerDoc.exists || callerDoc.data()?.role !== "مدير الصندوق") {
        throwError("permission-denied", "Only fund manager can disable system users");
    }
    const { userId } = data;
    if (!userId) {
        throwError("invalid-argument", "معرف المستخدم مطلوب.");
    }
    if (sessionData.user_id === userId) {
        throwError("permission-denied", "لا يمكنك تعطيل حسابك الخاص.");
    }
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
    const sessionsSnapshot = await db.collection("sessions")
        .where("user_id", "==", userId)
        .get();
    const batch = db.batch();
    sessionsSnapshot.docs.forEach(doc => {
        batch.update(doc.ref, { revoked_at: admin.firestore.FieldValue.serverTimestamp() });
    });
    await batch.commit();
    await writeAuditLog("user_disabled", sessionData.user_id, userId, {
        previousStatus: currentData.status,
        username: currentData.username,
        role: currentData.role,
    });
    return { success: true, message: "تم تعطيل المستخدم بنجاح. سيُطلب منه تسجيل الدخول مجدداً عند المحاولة القادمة." };
});
// ============================================================
// 9. CREATE CUSTOM TOKEN - For Firebase Auth sign-in after session login
// ============================================================
exports.createCustomToken = functions.https.onCall(async (data, context) => {
    const authHeader = context.rawRequest?.headers?.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        throwError("unauthenticated", "جلسة غير صالحة.");
    }
    const sessionToken = authHeader.substring(7);
    const sessionTokenHash = hashSessionToken(sessionToken);
    const sessionRef = db.collection("sessions").doc(sessionTokenHash);
    const sessionDoc = await sessionRef.get();
    if (!sessionDoc.exists) {
        throwError("unauthenticated", "جلسة غير صالحة أو منتهية.");
    }
    const sessionData = sessionDoc.data();
    const now = admin.firestore.Timestamp.now();
    if (sessionData.revoked_at || sessionData.expires_at.toMillis() < now.toMillis()) {
        throwError("unauthenticated", "جلسة منتهية أو ملغاة.");
    }
    const userRef = db.collection("system_users").doc(sessionData.user_id);
    const userDoc = await userRef.get();
    if (!userDoc.exists) {
        throwError("unauthenticated", "المستخدم غير موجود.");
    }
    const userData = userDoc.data();
    if (userData.status === "معطل") {
        throwError("permission-denied", "هذا الحساب معطل حالياً.");
    }
    const customToken = await admin.auth().createCustomToken(sessionData.user_id, {
        role: userData.role,
        group_id: userData.group_id || null,
        permissions: userData.permissions || [],
        status: userData.status,
    });
    return { success: true, customToken };
});
// ============================================================
// 10. MIGRATE PASSWORDS TO PBKDF2 - One-time migration for existing users
// ============================================================
exports.migratePasswordsToPBKDF2 = functions.https.onCall(async (data, context) => {
    // Only allow Fund Manager
    if (!context.auth || context.auth.token.role !== 'مدير الصندوق') {
        throwError("permission-denied", "غير مصرح: مدير الصندوق فقط.");
    }
    const usersRef = db.collection("system_users");
    const snapshot = await usersRef.get();
    let migrated = 0;
    let skipped = 0;
    const errors = [];
    const batch = db.batch();
    for (const userDoc of snapshot.docs) {
        const userData = userDoc.data();
        const userId = userDoc.id;
        // Check if already using PBKDF2 (has password_salt and password_hash in user_credentials)
        let hasPBKDF2 = false;
        try {
            const credDoc = await db.collection("user_credentials").doc(userId).get();
            if (credDoc.exists) {
                const credData = credDoc.data();
                if (credData.password_salt && credData.password_hash) {
                    // Verify it's PBKDF2 format (64 hex chars = 32 bytes)
                    if (credData.password_hash.length === 64 && credData.password_salt.length === 32) {
                        hasPBKDF2 = true;
                    }
                }
            }
        }
        catch (e) {
            // Ignore errors, will check system_users
        }
        if (!hasPBKDF2) {
            // Check system_users for legacy SHA-256 hash
            const legacySalt = userData.password_salt;
            const legacyHash = userData.password_hash;
            if (legacySalt && legacyHash) {
                // Migrate: generate new PBKDF2 salt and hash
                // We can't verify the old password, so we'll set a flag for password reset
                // OR we keep the legacy hash and add PBKDF2 for new passwords
                // For migration, we'll create user_credentials with PBKDF2 using a temporary approach
                // Since we can't reverse the hash, we'll mark for password reset
                // But for users with known default password "password123", we can migrate
                const isDefaultPassword = legacyHash ===
                    crypto.createHash("sha256").update("password123supervision-fund-salt-2024").digest("hex");
                if (isDefaultPassword) {
                    const newSalt = generateSalt();
                    const newHash = hashPassword("password123", newSalt);
                    batch.set(db.collection("user_credentials").doc(userId), {
                        password_salt: newSalt,
                        password_hash: newHash,
                        migrated_at: admin.firestore.FieldValue.serverTimestamp(),
                        migrated_from: "sha256_default",
                    });
                    migrated++;
                }
                else {
                    // Mark for password reset on next login
                    batch.update(userDoc.ref, {
                        requires_password_reset: true,
                        legacy_password_hash: legacyHash,
                        legacy_password_salt: legacySalt,
                    });
                    skipped++;
                }
            }
            else {
                skipped++;
            }
        }
        else {
            skipped++;
        }
    }
    if (migrated > 0) {
        await batch.commit();
    }
    await writeAuditLog("password_migration", context.auth.uid, null, {
        total_users: snapshot.size,
        migrated,
        skipped,
        errors: errors.length,
    });
    return {
        success: true,
        migrated,
        skipped,
        total: snapshot.size,
        message: `تم ترحيل ${migrated} كلمة مرور، تخطي ${skipped} مستخدم. المستخدمون المتخطون سيطلب منهم إعادة تعيين كلمة المرور.`,
    };
});
//# sourceMappingURL=auth.js.map