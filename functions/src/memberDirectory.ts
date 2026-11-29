import * as functions from "firebase-functions";
import * as admin from "firebase-admin";

const db = admin.firestore();

async function writeAuditLog(
  action: string,
  performedByUid: string | null,
  targetUserId: string | null,
  details: Record<string, any>
): Promise<void> {
  try {
    const sanitizedDetails: Record<string, any> = {};
    const sensitiveKeys = [
      'password', 'password_hash', 'password_salt', 'session_token',
      'token', 'secret', 'credential', 'email', 'customToken',
    ];
    for (const [key, value] of Object.entries(details)) {
      if (sensitiveKeys.includes(key.toLowerCase())) continue;
      sanitizedDetails[key] = value;
    }

    await db.collection("audit_logs").doc().set({
      action,
      performedByUid,
      targetUserId,
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
      details: sanitizedDetails,
    });
  } catch (error) {
    console.error("Failed to write audit log:", error);
  }
}

async function validateGroupId(groupId: string | null | undefined): Promise<boolean> {
  if (!groupId) return true;
  const groupDoc = await db.collection("groups").doc(groupId).get();
  return groupDoc.exists;
}

function throwError(code: string, message: string): never {
  throw new functions.https.HttpsError(code as any, message);
}

// ============================================================
// 1. Initialize Member Directory (callable by admin)
// ============================================================
export const initializeMemberDirectory = functions.https.onCall(
  async (data, context) => {
    const authHeader = context.rawRequest?.headers?.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      throwError("unauthenticated", "جلسة غير صالحة.");
    }

    const sessionToken = authHeader.substring(7);
    const crypto = require("crypto");
    const sessionTokenHash = crypto.createHash("sha256").update(sessionToken).digest("hex");

    const sessionRef = db.collection("sessions").doc(sessionTokenHash);
    const sessionDoc = await sessionRef.get();

    if (!sessionDoc.exists) {
      throwError("unauthenticated", "جلسة غير صالحة.");
    }

    const sessionData = sessionDoc.data()!;
    const now = admin.firestore.Timestamp.now();
    if (sessionData.revoked_at || sessionData.expires_at.toMillis() < now.toMillis()) {
      throwError("unauthenticated", "جلسة منتهية.");
    }

    const callerRef = db.collection("system_users").doc(sessionData.user_id);
    const callerDoc = await callerRef.get();
    if (!callerDoc.exists || callerDoc.data()?.role !== "مدير الصندوق") {
      throwError("permission-denied", "Only fund manager can initialize member directory");
    }

    const membersSnapshot = await db
      .collection("members")
      .where("member_status", "==", "نشط")
      .get();

    const batch = db.batch();
    let count = 0;

    membersSnapshot.docs.forEach((doc) => {
      const member = doc.data();
      const dirRef = db.collection("member_directory").doc(doc.id);
      batch.set(dirRef, {
        name: member.name,
        group_id: member.group_id,
        group_name: member.group_name,
        member_status: member.member_status,
        updated_at: admin.firestore.FieldValue.serverTimestamp(),
      });
      count++;
    });

    await batch.commit();
    return { success: true, initialized: count };
  }
);

// ============================================================
// 2. Sync Member Directory when member is updated
// ============================================================
export const syncMemberDirectory = functions.firestore
  .document("members/{memberId}")
  .onWrite(async (change, context) => {
    const memberId = context.params.memberId;
    const newData = change.after.exists ? change.after.data() : null;
    const oldData = change.before.exists ? change.before.data() : null;

    const dirRef = db.collection("member_directory").doc(memberId);

    if (!newData) {
      await dirRef.update({
        member_status: "موقوف",
        updated_at: admin.firestore.FieldValue.serverTimestamp(),
      });
      console.log(`Marked member ${memberId} as archived in directory`);
      return;
    }

    const relevantFields = ["name", "group_id", "group_name", "member_status"];
    const hasChanges = relevantFields.some(
      (field) => newData[field] !== oldData?.[field]
    );

    if (!hasChanges) {
      return;
    }

    await dirRef.set({
      name: newData.name,
      group_id: newData.group_id,
      group_name: newData.group_name,
      member_status: newData.member_status,
      updated_at: admin.firestore.FieldValue.serverTimestamp(),
    });
    console.log(`Synced member directory for ${memberId}`);
  });