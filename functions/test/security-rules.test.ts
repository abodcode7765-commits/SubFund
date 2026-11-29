import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import * as fs from "fs";
import * as path from "path";

const PROJECT_ROOT = path.resolve(__dirname, "..", "..");
const FIRESTORE_EMULATOR_HOST = "127.0.0.1";
const FIRESTORE_EMULATOR_PORT = 8080;
const PROJECT_ID = "supervision-fund-test";

let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      host: FIRESTORE_EMULATOR_HOST,
      port: FIRESTORE_EMULATOR_PORT,
      rules: fs.readFileSync(
        path.join(PROJECT_ROOT, "firestore.rules"),
        "utf8"
      ),
    },
  });
});

afterAll(async () => {
  await testEnv.cleanup();
});

beforeEach(async () => {
  await testEnv.clearFirestore();
});

// ============================================================
// Helper functions to create authenticated contexts
// ============================================================

function fundManagerAuth(uid = "fund-manager-uid") {
  return testEnv.authenticatedContext(uid, {
    role: "مدير الصندوق",
    group_id: null,
    permissions: [
      "dashboard",
      "members",
      "groups",
      "subscriptions",
      "payments",
      "overdue",
      "qittat",
      "marriage-aid",
      "expenses",
      "reports",
      "users",
      "settings",
    ],
    status: "نشط",
  });
}

function groupLeaderAuth(uid = "group-leader-uid", groupId = "group-1") {
  return testEnv.authenticatedContext(uid, {
    role: "رئيس المجموعة",
    group_id: groupId,
    permissions: [
      "dashboard",
      "members",
      "groups",
      "subscriptions",
      "overdue",
      "reports",
    ],
    status: "نشط",
  });
}

function qittaManagerAuth(uid = "qitta-manager-uid") {
  return testEnv.authenticatedContext(uid, {
    role: "مسؤول القطات",
    group_id: null,
    permissions: ["qittat"],
    status: "نشط",
  });
}

function disabledUserAuth(uid = "disabled-uid", role = "رئيس المجموعة") {
  return testEnv.authenticatedContext(uid, {
    role,
    group_id: "group-1",
    permissions: ["dashboard", "members"],
    status: "معطل",
  });
}

function unauthenticated() {
  return testEnv.unauthenticatedContext();
}

// ============================================================
// Original Tests
// ============================================================

describe("Firestore Security Rules - Original Tests", () => {
  // Test 1: Unauthenticated user cannot read members
  test("Unauthenticated user cannot read members collection", async () => {
    const db = unauthenticated().firestore();
    const ref = db.collection("members").doc("member-1");
    await assertFails(ref.get());
  });

  // Test 2: Group Leader can read own group members
  test("Group Leader can read members of their own group", async () => {
    const db = fundManagerAuth().firestore();
    await db.collection("groups").doc("group-1").set({
      name: "مجموعة الاختبار",
      leader_id: "leader-1",
      leader_name: "قائد المجموعة",
      description: "وصف",
      created_at: new Date(),
    });

    await db.collection("members").doc("member-1").set({
      name: "عضو اختبار",
      national_id: "1234567890",
      birth_date: "2000-01-01",
      group_id: "group-1",
      group_name: "مجموعة الاختبار",
      join_date: "2024-01-01",
      member_status: "نشط",
      subscription_status: "متأخر",
      serial: 1,
      created_at: new Date(),
    });

    const leaderDb = groupLeaderAuth("leader-1", "group-1").firestore();
    await assertSucceeds(leaderDb.collection("members").doc("member-1").get());
  });

  // Test 3: Group Leader cannot read other group members
  test("Group Leader cannot read members of another group", async () => {
    const db = fundManagerAuth().firestore();
    await db.collection("groups").doc("group-1").set({
      name: "مجموعة 1",
      leader_id: "leader-1",
      leader_name: "قائد 1",
      description: "وصف",
      created_at: new Date(),
    });
    await db.collection("groups").doc("group-2").set({
      name: "مجموعة 2",
      leader_id: "leader-2",
      leader_name: "قائد 2",
      description: "وصف",
      created_at: new Date(),
    });

    await db.collection("members").doc("member-1").set({
      name: "عضو مجموعة 1",
      national_id: "1111111111",
      birth_date: "2000-01-01",
      group_id: "group-1",
      group_name: "مجموعة 1",
      join_date: "2024-01-01",
      member_status: "نشط",
      subscription_status: "متأخر",
      serial: 1,
      created_at: new Date(),
    });

    await db.collection("members").doc("member-2").set({
      name: "عضو مجموعة 2",
      national_id: "2222222222",
      birth_date: "2000-01-01",
      group_id: "group-2",
      group_name: "مجموعة 2",
      join_date: "2024-01-01",
      member_status: "نشط",
      subscription_status: "متأخر",
      serial: 2,
      created_at: new Date(),
    });

    const leaderDb = groupLeaderAuth("leader-1", "group-1").firestore();
    await assertFails(leaderDb.collection("members").doc("member-2").get());
  });

  // Test 4: Group Leader cannot update members
  test("Group Leader cannot update members", async () => {
    const db = fundManagerAuth().firestore();
    await db.collection("members").doc("member-1").set({
      name: "عضو اختبار",
      national_id: "1234567890",
      birth_date: "2000-01-01",
      group_id: "group-1",
      group_name: "مجموعة الاختبار",
      join_date: "2024-01-01",
      member_status: "نشط",
      subscription_status: "متأخر",
      serial: 1,
      created_at: new Date(),
    });

    const leaderDb = groupLeaderAuth("leader-1", "group-1").firestore();
    await assertFails(leaderDb.collection("members").doc("member-1").update({ name: "تم التعديل" }));
  });

  // Test 5: Group Leader cannot create payments
  test("Group Leader cannot create payments", async () => {
    const db = fundManagerAuth().firestore();
    await db.collection("members").doc("member-1").set({
      name: "عضو اختبار",
      national_id: "1234567890",
      birth_date: "2000-01-01",
      group_id: "group-1",
      group_name: "مجموعة الاختبار",
      join_date: "2024-01-01",
      member_status: "نشط",
      subscription_status: "متأخر",
      serial: 1,
      created_at: new Date(),
    });

    const leaderDb = groupLeaderAuth("leader-1", "group-1").firestore();
    await assertFails(
      leaderDb.collection("payments").doc("payment-1").set({
        member_id: "member-1",
        member_name: "عضو اختبار",
        national_id: "1234567890",
        group_id: "group-1",
        group_name: "مجموعة الاختبار",
        year: 2024,
        months_label: "يناير",
        allocated_to_founding_halalas: 0,
        allocated_month_indices: [0],
        due_halalas_snapshot: 10000,
        amount_halalas: 10000,
        remaining_halalas_snapshot: 0,
        payment_method: "نقدي",
        date: "2024-01-15",
        status: "مكتمل",
        notes: "",
        idempotency_key: "test-key-1",
        created_at: new Date(),
      })
    );
  });

  // Test 6: Qitta Manager can read qittat
  test("Qitta Manager can read qittat collection", async () => {
    const db = fundManagerAuth().firestore();
    await db.collection("qittat").doc("qitta-1").set({
      name: "قطة اختبار",
      reason: "سبب",
      description: "وصف",
      created_at: new Date(),
      total_amount_halalas: 100000,
      distribution_mode: "equal",
      status: "قيد التحصيل",
      participants: [],
    });

    const qittaDb = qittaManagerAuth().firestore();
    await assertSucceeds(qittaDb.collection("qittat").doc("qitta-1").get());
  });

  // Test 7: Qitta Manager cannot update subscriptions
  test("Qitta Manager cannot update subscriptions", async () => {
    const db = fundManagerAuth().firestore();
    await db.collection("member_subscriptions").doc("sub-1").set({
      member_id: "member-1",
      year: 2024,
      founding_status: "overdue",
      founding_paid_halalas: 0,
      months: Array(12).fill("overdue"),
      month_paid_halalas: Array(12).fill(0),
    });

    const qittaDb = qittaManagerAuth().firestore();
    await assertFails(
      qittaDb.collection("member_subscriptions").doc("sub-1").update({
        founding_paid_halalas: 50000,
      })
    );
  });

  // Test 8: Qitta Manager cannot access Users page (system_users)
  test("Qitta Manager cannot read system_users", async () => {
    const db = fundManagerAuth().firestore();
    await db.collection("system_users").doc("user-1").set({
      name: "مستخدم اختبار",
      username: "test.user",
      role: "رئيس المجموعة",
      group_id: "group-1",
      group_name: "مجموعة الاختبار",
      permissions: ["dashboard", "members"],
      status: "نشط",
      created_at: new Date(),
      password_salt: "salt",
      password_hash: "hash",
    });

    const qittaDb = qittaManagerAuth().firestore();
    await assertFails(qittaDb.collection("system_users").doc("user-1").get());
  });

  // Test 9: Fund Manager can perform all operations
  test("Fund Manager can read all collections", async () => {
    const db = fundManagerAuth().firestore();

    await db.collection("members").doc("member-1").set({
      name: "عضو",
      national_id: "1234567890",
      birth_date: "2000-01-01",
      group_id: "group-1",
      group_name: "مجموعة",
      join_date: "2024-01-01",
      member_status: "نشط",
      subscription_status: "متأخر",
      serial: 1,
      created_at: new Date(),
    });

    await db.collection("groups").doc("group-1").set({
      name: "مجموعة",
      leader_id: "leader-1",
      leader_name: "قائد",
      description: "وصف",
      created_at: new Date(),
    });

    await db.collection("payments").doc("payment-1").set({
      member_id: "member-1",
      member_name: "عضو",
      national_id: "1234567890",
      group_id: "group-1",
      group_name: "مجموعة",
      year: 2024,
      months_label: "يناير",
      allocated_to_founding_halalas: 0,
      allocated_month_indices: [0],
      due_halalas_snapshot: 10000,
      amount_halalas: 10000,
      remaining_halalas_snapshot: 0,
      payment_method: "نقدي",
      date: "2024-01-15",
      status: "مكتمل",
      notes: "",
      idempotency_key: "test-key-1",
      created_at: new Date(),
    });

    await db.collection("expenses").doc("expense-1").set({
      operation_number: "EXP-2024-0001",
      year: 2024,
      title: "مصروف",
      reason: "سبب",
      category: "ضيافة ومناسبات",
      amount_halalas: 50000,
      balance_before_halalas: 100000,
      balance_after_halalas: 50000,
      date: "2024-01-15",
      recorded_by: "مدير",
      notes: "",
      created_at: new Date(),
    });

    await db.collection("qittat").doc("qitta-1").set({
      name: "قطة",
      reason: "سبب",
      description: "وصف",
      created_at: new Date(),
      total_amount_halalas: 100000,
      distribution_mode: "equal",
      status: "جديدة",
      participants: [],
    });

    await assertSucceeds(db.collection("members").doc("member-1").get());
    await assertSucceeds(db.collection("groups").doc("group-1").get());
    await assertSucceeds(db.collection("payments").doc("payment-1").get());
    await assertSucceeds(db.collection("expenses").doc("expense-1").get());
    await assertSucceeds(db.collection("qittat").doc("qitta-1").get());
  });

  // Test 10: Disabled user cannot read any data
  test("Disabled user cannot read members", async () => {
    const db = fundManagerAuth().firestore();
    await db.collection("members").doc("member-1").set({
      name: "عضو",
      national_id: "1234567890",
      birth_date: "2000-01-01",
      group_id: "group-1",
      group_name: "مجموعة",
      join_date: "2024-01-01",
      member_status: "نشط",
      subscription_status: "متأخر",
      serial: 1,
      created_at: new Date(),
    });

    const disabledDb = disabledUserAuth().firestore();
    await assertFails(disabledDb.collection("members").doc("member-1").get());
  });

  // Test 11: User cannot modify their own role/permissions in system_users
  test("User cannot modify their own role in system_users", async () => {
    const db = fundManagerAuth().firestore();
    await db.collection("system_users").doc("user-1").set({
      name: "مستخدم",
      username: "user",
      role: "رئيس المجموعة",
      group_id: "group-1",
      group_name: "مجموعة",
      permissions: ["dashboard", "members"],
      status: "نشط",
      created_at: new Date(),
      password_salt: "salt",
      password_hash: "hash",
    });

    const userDb = groupLeaderAuth("user-1").firestore();
    await assertFails(
      userDb.collection("system_users").doc("user-1").update({
        role: "مدير الصندوق",
        permissions: ["dashboard", "members", "users", "settings"],
      })
    );
  });

  // Test 12: Fund Manager can create users
  test("Fund Manager can create system_users", async () => {
    const db = fundManagerAuth().firestore();
    await assertSucceeds(
      db.collection("system_users").doc("new-user").set({
        name: "مستخدم جديد",
        username: "new.user",
        role: "رئيس المجموعة",
        group_id: "group-1",
        group_name: "مجموعة",
        permissions: ["dashboard", "members"],
        status: "نشط",
        created_at: new Date(),
        password_salt: "salt",
        password_hash: "hash",
      })
    );
  });

  // Test 13: Group Leader cannot create groups
  test("Group Leader cannot create groups", async () => {
    const leaderDb = groupLeaderAuth().firestore();
    await assertFails(
      leaderDb.collection("groups").doc("new-group").set({
        name: "مجموعة جديدة",
        leader_id: "leader-1",
        leader_name: "قائد",
        description: "وصف",
        created_at: new Date(),
      })
    );
  });

  // Test 14: Fund Manager can update expenses
  test("Fund Manager can update expenses", async () => {
    const db = fundManagerAuth().firestore();
    await db.collection("expenses").doc("expense-1").set({
      operation_number: "EXP-2024-0001",
      year: 2024,
      title: "مصروف",
      reason: "سبب",
      category: "ضيافة ومناسبات",
      amount_halalas: 50000,
      balance_before_halalas: 100000,
      balance_after_halalas: 50000,
      date: "2024-01-15",
      recorded_by: "مدير",
      notes: "",
      created_at: new Date(),
    });

    await assertSucceeds(
      db.collection("expenses").doc("expense-1").update({
        amount_halalas: 60000,
        notes: "تم التحديث",
      })
    );
  });

  // Test 15: Qitta Manager can update qittat participants
  test("Qitta Manager can update qitta participants", async () => {
    const db = fundManagerAuth().firestore();
    await db.collection("qittat").doc("qitta-1").set({
      name: "قطة",
      reason: "سبب",
      description: "وصف",
      created_at: new Date(),
      total_amount_halalas: 100000,
      distribution_mode: "equal",
      status: "قيد التحصيل",
      participants: [
        {
          member_id: "member-1",
          member_name: "عضو",
          share_amount_halalas: 50000,
          paid_amount_halalas: 0,
          status: "لم يدفع",
        },
      ],
    });

    const qittaDb = qittaManagerAuth().firestore();
    await assertSucceeds(
      qittaDb.collection("qittat").doc("qitta-1").update({
        participants: [
          {
            member_id: "member-1",
            member_name: "عضو",
            share_amount_halalas: 50000,
            paid_amount_halalas: 50000,
            status: "سدد كامل المبلغ",
          },
        ],
        status: "مكتملة",
      })
    );
  });
});

// ============================================================
// Additional Coverage Tests
// ============================================================

describe("Firestore Security Rules - Additional Coverage Tests", () => {
  // Test: Subscriptions collection (HIGH-07)
  test("Fund Manager can read subscriptions", async () => {
    const db = fundManagerAuth().firestore();
    await db.collection("members").doc("member-1").set({
      name: "عضو",
      national_id: "1234567890",
      birth_date: "2000-01-01",
      group_id: "group-1",
      group_name: "مجموعة",
      join_date: "2024-01-01",
      member_status: "نشط",
      subscription_status: "متأخر",
      serial: 1,
      created_at: new Date(),
    });

    await db.collection("subscriptions").doc("sub-1").set({
      member_id: "member-1",
      year: 2024,
      founding_status: "paid",
      founding_paid_halalas: 10000,
      months: Array(12).fill("paid"),
      month_paid_halalas: Array(12).fill(2000),
    });

    await assertSucceeds(db.collection("subscriptions").doc("sub-1").get());
  });

  test("Group Leader can read subscriptions of own group members", async () => {
    const db = fundManagerAuth().firestore();
    await db.collection("members").doc("member-1").set({
      name: "عضو",
      national_id: "1234567890",
      birth_date: "2000-01-01",
      group_id: "group-1",
      group_name: "مجموعة",
      join_date: "2024-01-01",
      member_status: "نشط",
      subscription_status: "متأخر",
      serial: 1,
      created_at: new Date(),
    });

    await db.collection("subscriptions").doc("sub-1").set({
      member_id: "member-1",
      year: 2024,
      founding_status: "paid",
      founding_paid_halalas: 10000,
      months: Array(12).fill("paid"),
      month_paid_halalas: Array(12).fill(2000),
    });

    const leaderDb = groupLeaderAuth("leader-1", "group-1").firestore();
    await assertSucceeds(leaderDb.collection("subscriptions").doc("sub-1").get());
  });

  test("Group Leader cannot read subscriptions of other group members", async () => {
    const db = fundManagerAuth().firestore();
    await db.collection("members").doc("member-1").set({
      name: "عضو مجموعة 1",
      national_id: "1111111111",
      birth_date: "2000-01-01",
      group_id: "group-1",
      group_name: "مجموعة 1",
      join_date: "2024-01-01",
      member_status: "نشط",
      subscription_status: "متأخر",
      serial: 1,
      created_at: new Date(),
    });

    await db.collection("members").doc("member-2").set({
      name: "عضو مجموعة 2",
      national_id: "2222222222",
      birth_date: "2000-01-01",
      group_id: "group-2",
      group_name: "مجموعة 2",
      join_date: "2024-01-01",
      member_status: "نشط",
      subscription_status: "متأخر",
      serial: 2,
      created_at: new Date(),
    });

    await db.collection("subscriptions").doc("sub-1").set({
      member_id: "member-2",
      year: 2024,
      founding_status: "paid",
      founding_paid_halalas: 10000,
      months: Array(12).fill("paid"),
      month_paid_halalas: Array(12).fill(2000),
    });

    const leaderDb = groupLeaderAuth("leader-1", "group-1").firestore();
    await assertFails(leaderDb.collection("subscriptions").doc("sub-1").get());
  });

  test("Qitta Manager cannot read subscriptions", async () => {
    const db = fundManagerAuth().firestore();
    await db.collection("members").doc("member-1").set({
      name: "عضو",
      national_id: "1234567890",
      birth_date: "2000-01-01",
      group_id: "group-1",
      group_name: "مجموعة",
      join_date: "2024-01-01",
      member_status: "نشط",
      subscription_status: "متأخر",
      serial: 1,
      created_at: new Date(),
    });

    await db.collection("subscriptions").doc("sub-1").set({
      member_id: "member-1",
      year: 2024,
      founding_status: "paid",
      founding_paid_halalas: 10000,
      months: Array(12).fill("paid"),
      month_paid_halalas: Array(12).fill(2000),
    });

    const qittaDb = qittaManagerAuth().firestore();
    await assertFails(qittaDb.collection("subscriptions").doc("sub-1").get());
  });

  test("Fund Manager can create and update subscriptions", async () => {
    const db = fundManagerAuth().firestore();
    await db.collection("members").doc("member-1").set({
      name: "عضو",
      national_id: "1234567890",
      birth_date: "2000-01-01",
      group_id: "group-1",
      group_name: "مجموعة",
      join_date: "2024-01-01",
      member_status: "نشط",
      subscription_status: "متأخر",
      serial: 1,
      created_at: new Date(),
    });

    await assertSucceeds(
      db.collection("subscriptions").doc("sub-1").set({
        member_id: "member-1",
        year: 2024,
        founding_status: "overdue",
        founding_paid_halalas: 0,
        months: Array(12).fill("overdue"),
        month_paid_halalas: Array(12).fill(0),
      })
    );

    await assertSucceeds(
      db.collection("subscriptions").doc("sub-1").update({
        founding_paid_halalas: 5000,
        founding_status: "partial",
      })
    );
  });

  // Test: Cash Transactions
  test("Fund Manager can read cash_transactions", async () => {
    const db = fundManagerAuth().firestore();
    await db.collection("cash_transactions").doc("tx-1").set({
      direction: "income",
      category: "subscription",
      amount_halalas: 10000,
      date: "2024-01-15",
      year: 2024,
      member_id: "member-1",
      member_name: "عضو",
      group_id: "group-1",
      group_name: "مجموعة",
      source_type: "subscription",
      source_id: "payment-1",
      description: "دفعة اشتراك",
      notes: "",
      recorded_by: "مدير",
      idempotency_key: "tx-key-1",
      created_at: new Date(),
    });

    await assertSucceeds(db.collection("cash_transactions").doc("tx-1").get());
  });

  test("Group Leader can read cash_transactions of own group", async () => {
    const db = fundManagerAuth().firestore();
    await db.collection("cash_transactions").doc("tx-1").set({
      direction: "income",
      category: "subscription",
      amount_halalas: 10000,
      date: "2024-01-15",
      year: 2024,
      member_id: "member-1",
      member_name: "عضو",
      group_id: "group-1",
      group_name: "مجموعة",
      source_type: "subscription",
      source_id: "payment-1",
      description: "دفعة اشتراك",
      notes: "",
      recorded_by: "مدير",
      idempotency_key: "tx-key-1",
      created_at: new Date(),
    });

    const leaderDb = groupLeaderAuth("leader-1", "group-1").firestore();
    await assertSucceeds(leaderDb.collection("cash_transactions").doc("tx-1").get());
  });

  test("Group Leader cannot read cash_transactions of other group", async () => {
    const db = fundManagerAuth().firestore();
    await db.collection("cash_transactions").doc("tx-1").set({
      direction: "income",
      category: "subscription",
      amount_halalas: 10000,
      date: "2024-01-15",
      year: 2024,
      member_id: "member-1",
      member_name: "عضو",
      group_id: "group-2",
      group_name: "مجموعة 2",
      source_type: "subscription",
      source_id: "payment-1",
      description: "دفعة اشتراك",
      notes: "",
      recorded_by: "مدير",
      idempotency_key: "tx-key-1",
      created_at: new Date(),
    });

    const leaderDb = groupLeaderAuth("leader-1", "group-1").firestore();
    await assertFails(leaderDb.collection("cash_transactions").doc("tx-1").get());
  });

  test("Fund Manager can create cash_transactions", async () => {
    const db = fundManagerAuth().firestore();
    await assertSucceeds(
      db.collection("cash_transactions").doc("tx-1").set({
        direction: "income",
        category: "subscription",
        amount_halalas: 10000,
        date: "2024-01-15",
        year: 2024,
        member_id: "member-1",
        member_name: "عضو",
        group_id: "group-1",
        group_name: "مجموعة",
        source_type: "subscription",
        source_id: "payment-1",
        description: "دفعة اشتراك",
        notes: "",
        recorded_by: "مدير",
        idempotency_key: "tx-key-1",
        created_at: new Date(),
      })
    );
  });

  // Test: Financial Transactions (admin only)
  test("Fund Manager can read financial_transactions", async () => {
    const db = fundManagerAuth().firestore();
    await db.collection("financial_transactions").doc("ft-1").set({
      idempotency_key: "payment-key-1",
      type: "payment",
      reference_id: "payment-1",
      created_at: new Date(),
    });

    await assertSucceeds(db.collection("financial_transactions").doc("ft-1").get());
  });

  test("Fund Manager can create financial_transactions", async () => {
    const db = fundManagerAuth().firestore();
    await assertSucceeds(
      db.collection("financial_transactions").doc("ft-1").set({
        idempotency_key: "payment-key-1",
        type: "payment",
        reference_id: "payment-1",
        created_at: new Date(),
      })
    );
  });

  test("Group Leader cannot read financial_transactions", async () => {
    const db = fundManagerAuth().firestore();
    await db.collection("financial_transactions").doc("ft-1").set({
      idempotency_key: "payment-key-1",
      type: "payment",
      reference_id: "payment-1",
      created_at: new Date(),
    });

    const leaderDb = groupLeaderAuth().firestore();
    await assertFails(leaderDb.collection("financial_transactions").doc("ft-1").get());
  });

  // Test: Audit Logs (admin only)
  test("Fund Manager can read audit_logs", async () => {
    const db = fundManagerAuth().firestore();
    await db.collection("audit_logs").doc("log-1").set({
      actor_user_id: "user-1",
      action: "create",
      entity_type: "member",
      entity_id: "member-1",
      before_json: null,
      after_json: { name: "عضو" },
      ip_address: "127.0.0.1",
      created_at: new Date(),
    });

    await assertSucceeds(db.collection("audit_logs").doc("log-1").get());
  });

  test("Fund Manager can create audit_logs", async () => {
    const db = fundManagerAuth().firestore();
    await assertSucceeds(
      db.collection("audit_logs").doc("log-1").set({
        actor_user_id: "user-1",
        action: "create",
        entity_type: "member",
        entity_id: "member-1",
        before_json: null,
        after_json: { name: "عضو" },
        ip_address: "127.0.0.1",
        created_at: new Date(),
      })
    );
  });

  test("Group Leader cannot read audit_logs", async () => {
    const db = fundManagerAuth().firestore();
    await db.collection("audit_logs").doc("log-1").set({
      actor_user_id: "user-1",
      action: "create",
      entity_type: "member",
      entity_id: "member-1",
      before_json: null,
      after_json: { name: "عضو" },
      ip_address: "127.0.0.1",
      created_at: new Date(),
    });

    const leaderDb = groupLeaderAuth().firestore();
    await assertFails(leaderDb.collection("audit_logs").doc("log-1").get());
  });

  // Test: Fund Settings
  test("All active users can read fund_settings", async () => {
    const db = fundManagerAuth().firestore();
    await db.collection("fund_settings").doc("default").set({
      fund_name: "صندوق الإشراف",
      sub_name: "ذوي محسن",
      currency: "ر.س",
      city: "الرياض",
      notify_on_payment: true,
      notify_on_overdue: true,
      notify_on_marriage_aid: true,
      monthly_reminder_day: 25,
      compact_tables: false,
    });

    await assertSucceeds(db.collection("fund_settings").doc("default").get());

    const leaderDb = groupLeaderAuth().firestore();
    await assertSucceeds(leaderDb.collection("fund_settings").doc("default").get());

    const qittaDb = qittaManagerAuth().firestore();
    await assertSucceeds(qittaDb.collection("fund_settings").doc("default").get());
  });

  test("Fund Manager can update fund_settings", async () => {
    const db = fundManagerAuth().firestore();
    await db.collection("fund_settings").doc("default").set({
      fund_name: "صندوق الإشراف",
      sub_name: "ذوي محسن",
      currency: "ر.س",
      city: "الرياض",
      notify_on_payment: true,
      notify_on_overdue: true,
      notify_on_marriage_aid: true,
      monthly_reminder_day: 25,
      compact_tables: false,
    });

    await assertSucceeds(
      db.collection("fund_settings").doc("default").update({
        fund_name: "صندوق معدّل",
      })
    );
  });

  test("Group Leader cannot update fund_settings", async () => {
    const db = fundManagerAuth().firestore();
    await db.collection("fund_settings").doc("default").set({
      fund_name: "صندوق الإشراف",
      sub_name: "ذوي محسن",
      currency: "ر.س",
      city: "الرياض",
      notify_on_payment: true,
      notify_on_overdue: true,
      notify_on_marriage_aid: true,
      monthly_reminder_day: 25,
      compact_tables: false,
    });

    const leaderDb = groupLeaderAuth().firestore();
    await assertFails(
      leaderDb.collection("fund_settings").doc("default").update({
        fund_name: "صندوق معدّل",
      })
    );
  });

  // Test: Year Configs
  test("All active users can read year_configs", async () => {
    const db = fundManagerAuth().firestore();
    await db.collection("year_configs").doc("2024").set({
      year: 2024,
      founding_fee: 10000,
      monthly_fee: 2000,
      months_count: 12,
    });

    await assertSucceeds(db.collection("year_configs").doc("2024").get());

    const leaderDb = groupLeaderAuth().firestore();
    await assertSucceeds(leaderDb.collection("year_configs").doc("2024").get());
  });

  test("Fund Manager can create and update year_configs", async () => {
    const db = fundManagerAuth().firestore();
    await assertSucceeds(
      db.collection("year_configs").doc("2025").set({
        year: 2025,
        founding_fee: 15000,
        monthly_fee: 2500,
        months_count: 12,
      })
    );

    await assertSucceeds(
      db.collection("year_configs").doc("2025").update({
        monthly_fee: 3000,
      })
    );
  });

  // Test: Marriage Aids (admin only)
  test("Fund Manager can read marriage_aids", async () => {
    const db = fundManagerAuth().firestore();
    await db.collection("marriage_aids").doc("aid-1").set({
      member_id: "member-1",
      member_name: "عضو",
      national_id: "1234567890",
      birth_date: "2000-01-01",
      amount_halalas: 500000,
      due_date: "2024-06-15",
      disbursement_date: "",
      status: "مستحقة",
      notes: "",
    });

    await assertSucceeds(db.collection("marriage_aids").doc("aid-1").get());
  });

  test("Fund Manager can create and update marriage_aids", async () => {
    const db = fundManagerAuth().firestore();
    await assertSucceeds(
      db.collection("marriage_aids").doc("aid-1").set({
        member_id: "member-1",
        member_name: "عضو",
        national_id: "1234567890",
        birth_date: "2000-01-01",
        amount_halalas: 500000,
        due_date: "2024-06-15",
        disbursement_date: "",
        status: "مستحقة",
        notes: "",
      })
    );

    await assertSucceeds(
      db.collection("marriage_aids").doc("aid-1").update({
        status: "تم الصرف",
        disbursement_date: "2024-06-20",
      })
    );
  });

  test("Group Leader cannot read marriage_aids", async () => {
    const db = fundManagerAuth().firestore();
    await db.collection("marriage_aids").doc("aid-1").set({
      member_id: "member-1",
      member_name: "عضو",
      national_id: "1234567890",
      birth_date: "2000-01-01",
      amount_halalas: 500000,
      due_date: "2024-06-15",
      disbursement_date: "",
      status: "مستحقة",
      notes: "",
    });

    const leaderDb = groupLeaderAuth().firestore();
    await assertFails(leaderDb.collection("marriage_aids").doc("aid-1").get());
  });

  // Test: Qitta participants subcollection
  test("Qitta Manager can read qittat participants subcollection", async () => {
    const db = fundManagerAuth().firestore();
    await db.collection("qittat").doc("qitta-1").set({
      name: "قطة",
      reason: "سبب",
      description: "وصف",
      created_at: new Date(),
      total_amount_halalas: 100000,
      distribution_mode: "equal",
      status: "قيد التحصيل",
      participants: [],
    });

    await db.collection("qittat").doc("qitta-1").collection("participants").doc("p1").set({
      member_id: "member-1",
      member_name: "عضو",
      share_amount_halalas: 50000,
      paid_amount_halalas: 0,
      status: "لم يدفع",
    });

    const qittaDb = qittaManagerAuth().firestore();
    await assertSucceeds(qittaDb.collection("qittat").doc("qitta-1").collection("participants").doc("p1").get());
  });

  test("Fund Manager can read qittat participants subcollection", async () => {
    const db = fundManagerAuth().firestore();
    await db.collection("qittat").doc("qitta-1").set({
      name: "قطة",
      reason: "سبب",
      description: "وصف",
      created_at: new Date(),
      total_amount_halalas: 100000,
      distribution_mode: "equal",
      status: "قيد التحصيل",
      participants: [],
    });

    await db.collection("qittat").doc("qitta-1").collection("participants").doc("p1").set({
      member_id: "member-1",
      member_name: "عضو",
      share_amount_halalas: 50000,
      paid_amount_halalas: 0,
      status: "لم يدفع",
    });

    await assertSucceeds(db.collection("qittat").doc("qitta-1").collection("participants").doc("p1").get());
  });

  test("Group Leader cannot read qittat participants subcollection", async () => {
    const db = fundManagerAuth().firestore();
    await db.collection("qittat").doc("qitta-1").set({
      name: "قطة",
      reason: "سبب",
      description: "وصف",
      created_at: new Date(),
      total_amount_halalas: 100000,
      distribution_mode: "equal",
      status: "قيد التحصيل",
      participants: [],
    });

    await db.collection("qittat").doc("qitta-1").collection("participants").doc("p1").set({
      member_id: "member-1",
      member_name: "عضو",
      share_amount_halalas: 50000,
      paid_amount_halalas: 0,
      status: "لم يدفع",
    });

    const leaderDb = groupLeaderAuth().firestore();
    await assertFails(leaderDb.collection("qittat").doc("qitta-1").collection("participants").doc("p1").get());
  });

  // Test: Group Leader dues/overdue read
  test("Group Leader can read dues of own group members", async () => {
    const db = fundManagerAuth().firestore();
    await db.collection("members").doc("member-1").set({
      name: "عضو",
      national_id: "1234567890",
      birth_date: "2000-01-01",
      group_id: "group-1",
      group_name: "مجموعة",
      join_date: "2024-01-01",
      member_status: "نشط",
      subscription_status: "متأخر",
      serial: 1,
      created_at: new Date(),
    });

    await db.collection("dues").doc("due-1").set({
      member_id: "member-1",
      member_name: "عضو",
      national_id: "1234567890",
      group_id: "group-1",
      group_name: "مجموعة",
      year: 2024,
      type: "monthly",
      month_key: 0,
      amount_due_halalas: 2000,
      amount_paid_halalas: 0,
      amount_remaining_halalas: 2000,
      status: "overdue",
      created_at: new Date(),
      updated_at: new Date(),
    });

    const leaderDb = groupLeaderAuth("leader-1", "group-1").firestore();
    await assertSucceeds(leaderDb.collection("dues").doc("due-1").get());
  });

  // Test: Qitta Manager member_directory read
  test("Qitta Manager can read member_directory for participant picker", async () => {
    const db = fundManagerAuth().firestore();
    await db.collection("member_directory").doc("member-1").set({
      name: "عضو",
      group_id: "group-1",
      group_name: "مجموعة",
      member_status: "نشط",
      updated_at: new Date(),
    });

    const qittaDb = qittaManagerAuth().firestore();
    await assertSucceeds(qittaDb.collection("member_directory").doc("member-1").get());
  });

  // Test: Disabled Fund Manager access (LOW-10)
  test("Disabled Fund Manager cannot read admin-only collections", async () => {
    const db = fundManagerAuth().firestore();
    await db.collection("expenses").doc("expense-1").set({
      operation_number: "EXP-2024-0001",
      year: 2024,
      title: "مصروف",
      reason: "سبب",
      category: "ضيافة ومناسبات",
      amount_halalas: 50000,
      balance_before_halalas: 100000,
      balance_after_halalas: 50000,
      date: "2024-01-15",
      recorded_by: "مدير",
      notes: "",
      created_at: new Date(),
    });

    await db.collection("marriage_aids").doc("aid-1").set({
      member_id: "member-1",
      member_name: "عضو",
      national_id: "1234567890",
      birth_date: "2000-01-01",
      amount_halalas: 500000,
      due_date: "2024-06-15",
      disbursement_date: "",
      status: "مستحقة",
      notes: "",
    });

    await db.collection("audit_logs").doc("log-1").set({
      actor_user_id: "user-1",
      action: "create",
      entity_type: "member",
      entity_id: "member-1",
      before_json: null,
      after_json: { name: "عضو" },
      ip_address: "127.0.0.1",
      created_at: new Date(),
    });

    const disabledDb = disabledUserAuth("disabled-fm", "مدير الصندوق").firestore();
    await assertFails(disabledDb.collection("expenses").doc("expense-1").get());
    await assertFails(disabledDb.collection("marriage_aids").doc("aid-1").get());
    await assertFails(disabledDb.collection("audit_logs").doc("log-1").get());
  });

  // Test: Direct document access by ID (bypass query)
  test("Group Leader cannot access member by ID from other group", async () => {
    const db = fundManagerAuth().firestore();
    await db.collection("members").doc("member-2").set({
      name: "عضو مجموعة 2",
      national_id: "2222222222",
      birth_date: "2000-01-01",
      group_id: "group-2",
      group_name: "مجموعة 2",
      join_date: "2024-01-01",
      member_status: "نشط",
      subscription_status: "متأخر",
      serial: 2,
      created_at: new Date(),
    });

    const leaderDb = groupLeaderAuth("leader-1", "group-1").firestore();
    await assertFails(leaderDb.collection("members").doc("member-2").get());
  });

  // Test: User self-update restrictions
  test("User cannot modify own group_id in system_users", async () => {
    const db = fundManagerAuth().firestore();
    await db.collection("system_users").doc("user-1").set({
      name: "مستخدم",
      username: "user",
      role: "رئيس المجموعة",
      group_id: "group-1",
      group_name: "مجموعة",
      permissions: ["dashboard", "members"],
      status: "نشط",
      created_at: new Date(),
      password_salt: "salt",
      password_hash: "hash",
    });

    const userDb = groupLeaderAuth("user-1").firestore();
    await assertFails(
      userDb.collection("system_users").doc("user-1").update({
        group_id: "group-2",
      })
    );
  });

  test("User cannot modify own permissions in system_users", async () => {
    const db = fundManagerAuth().firestore();
    await db.collection("system_users").doc("user-1").set({
      name: "مستخدم",
      username: "user",
      role: "رئيس المجموعة",
      group_id: "group-1",
      group_name: "مجموعة",
      permissions: ["dashboard", "members"],
      status: "نشط",
      created_at: new Date(),
      password_salt: "salt",
      password_hash: "hash",
    });

    const userDb = groupLeaderAuth("user-1").firestore();
    await assertFails(
      userDb.collection("system_users").doc("user-1").update({
        permissions: ["dashboard", "members", "users", "settings"],
      })
    );
  });
});