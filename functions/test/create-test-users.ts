import { initializeTestEnvironment } from "@firebase/rules-unit-testing";
import * as admin from "firebase-admin";
import * as crypto from "crypto";

const PROJECT_ID = "supervision-fund-test";
const FIRESTORE_EMULATOR_HOST = "127.0.0.1";
const FIRESTORE_EMULATOR_PORT = 8080;

admin.initializeApp({ projectId: PROJECT_ID });
const db = admin.firestore();
const auth = admin.auth();

process.env.FIREBASE_AUTH_EMULATOR_HOST = "localhost:9099";
process.env.FIRESTORE_EMULATOR_HOST = "localhost:8080";

const PBKDF2_ITERATIONS = 200000;
const KEY_LENGTH = 32;
const HASH_ALGORITHM = "sha256";
const SALT_LENGTH = 16;

function generateSalt(): string {
  return crypto.randomBytes(SALT_LENGTH).toString("hex");
}

function hashPassword(password: string, salt: string): string {
  return crypto.pbkdf2Sync(password, salt, PBKDF2_ITERATIONS, KEY_LENGTH, HASH_ALGORITHM).toString("hex");
}

const TEST_PASSWORD = "TestPass123!";

const testUsers = [
  {
    uid: "test-fm-uid",
    email: "fm@test.local",
    password: TEST_PASSWORD,
    displayName: "Fund Manager Test",
    role: "مدير الصندوق",
    groupId: null,
    groupName: "",
    permissions: [
      "dashboard", "members", "groups", "subscriptions", "payments",
      "overdue", "qittat", "marriage-aid", "expenses", "reports",
      "users", "settings"
    ],
    status: "نشط",
  },
  {
    uid: "test-gl-uid",
    email: "gl@test.local",
    password: TEST_PASSWORD,
    displayName: "Group Leader Test",
    role: "رئيس المجموعة",
    groupId: "grp-test-1",
    groupName: "مجموعة الاختبار",
    permissions: [
      "dashboard", "members", "groups", "subscriptions", "overdue", "reports"
    ],
    status: "نشط",
  },
  {
    uid: "test-qm-uid",
    email: "qm@test.local",
    password: TEST_PASSWORD,
    displayName: "Qitta Manager Test",
    role: "مسؤول القطات",
    groupId: null,
    groupName: "",
    permissions: ["qittat"],
    status: "نشط",
  }
];

async function createTestUsers() {
  console.log("Creating test users in Firebase Auth Emulator and Firestore Emulator...\n");

  for (const user of testUsers) {
    const salt = generateSalt();
    const hash = hashPassword(user.password, salt);

    try {
      await auth.createUser({
        uid: user.uid,
        email: user.email,
        password: user.password,
        displayName: user.displayName,
        emailVerified: true,
        disabled: false,
      });
      console.log(`✅ Created Auth user: ${user.uid} (${user.email})`);
    } catch (e: unknown) {
      const err = e as { code?: string; message?: string };
      if (err.code === "auth/uid-already-exists" || err.code === "auth/email-already-exists") {
        console.log(`⚠️  Auth user already exists: ${user.uid}`);
      } else {
        console.error(`❌ Error creating Auth user ${user.uid}:`, err.message);
        continue;
      }
    }

    try {
      await db.collection("system_users").doc(user.uid).set({
        name: user.displayName,
        username: user.email.split("@")[0],
        role: user.role,
        group_id: user.groupId,
        group_name: user.groupName,
        permissions: user.permissions,
        status: user.status,
        created_at: admin.firestore.FieldValue.serverTimestamp(),
        password_salt: salt,
        password_hash: hash,
        firebase_uid: user.uid,
      });
      console.log(`✅ Created system_users doc: ${user.uid}`);
    } catch (e: unknown) {
      const err = e as { message?: string };
      console.error(`❌ Error creating system_users doc ${user.uid}:`, err.message);
    }

    console.log("");
  }

  try {
    await db.collection("groups").doc("grp-test-1").set({
      id: "grp-test-1",
      name: "مجموعة الاختبار",
      leader_id: "test-gl-uid",
      leader_user_id: "test-gl-uid",
      leader_name: "Group Leader Test",
      description: "Test group for QA",
      created_at: new Date(),
    });
    console.log("✅ Created test group: grp-test-1");
  } catch (e: unknown) {
    const err = e as { message?: string };
    console.log("⚠️  Test group may already exist");
  }

  const members = [
    { id: "mem-test-1", serial: 1, name: "عضو اختبار 1", national_id: "1111111111", birth_date: "2000-01-01", group_id: "grp-test-1", group_name: "مجموعة الاختبار", join_date: "2024-01-01", member_status: "نشط", subscription_status: "متأخر", created_at: new Date() },
    { id: "mem-test-2", serial: 2, name: "عضو اختبار 2", national_id: "2222222222", birth_date: "2000-02-01", group_id: "grp-test-1", group_name: "مجموعة الاختبار", join_date: "2024-01-01", member_status: "نشط", subscription_status: "متأخر", created_at: new Date() },
    { id: "mem-test-3", serial: 3, name: "عضو اختبار 3", national_id: "3333333333", birth_date: "2000-03-01", group_id: "grp-test-1", group_name: "مجموعة الاختبار", join_date: "2024-01-01", member_status: "نشط", subscription_status: "متأخر", created_at: new Date() },
  ];

  for (const m of members) {
    try {
      await db.collection("members").doc(m.id).set(m);
      console.log(`✅ Created test member: ${m.id}`);
    } catch (e: unknown) {
      const err = e as { message?: string };
      console.log(`⚠️  Test member may already exist: ${m.id}`);
    }
  }

  for (const m of members) {
    try {
      await db.collection("member_directory").doc(m.id).set({
        name: m.name,
        group_id: m.group_id,
        group_name: m.group_name,
        member_status: m.member_status,
        updated_at: new Date(),
      });
      console.log(`✅ Created member_directory entry: ${m.id}`);
    } catch (e: unknown) {
      const err = e as { message?: string };
      console.log(`⚠️  member_directory may exist: ${m.id}`);
    }
  }

  console.log("\n✅ All test users and data created successfully!");
  console.log("\nTest Credentials (Emulator Only):");
  console.log("  Fund Manager:    fm@test.local / TestPass123!");
  console.log("  Group Leader:    gl@test.local / TestPass123!");
  console.log("  Qitta Manager:   qm@test.local / TestPass123!");
  console.log("\n⚠️  These credentials are for Emulator testing only.");
  console.log("⚠️  Do NOT use in Staging or Production.");
}

createTestUsers().catch(e => {
  console.error("❌ Fatal error:", e);
  process.exit(1);
});