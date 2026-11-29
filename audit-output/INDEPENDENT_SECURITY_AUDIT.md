# Independent Security Audit Report
**Project:** صندوق الإشراف (ذوي محسن)  
**Date:** 2026-11-25  
**Auditor:** Independent Security Auditor & Senior QA Engineer  
**Scope:** Firebase Authentication, Cloud Functions, Firestore Security Rules, Custom Claims, Permission Matrix  

---

## 1. Authentication Architecture Summary

### 1.1 Current Flow (Verified)
```
Username + Password
    → Cloud Function: signInWithCustomAuth
        → Validates credentials against system_users (PBKDF2 200k iterations, timing-safe)
        → Checks account status (disabled = reject)
        → Issues Firebase Custom Token with Custom Claims (role, group_id, permissions, status)
    → Client: signInWithCustomToken(customToken)
        → Establishes Firebase Auth session
        → onAuthStateChanged fires
    → Client: Loads user document from system_users (by firebaseUser.uid)
    → Client: Syncs Custom Claims via getIdTokenResult()
    → Firestore Security Rules: Enforce authorization via request.auth.token
```

**Assessment:** ✅ **Flow is correctly implemented and connected.** All components exist and are wired together. The legacy `CustomAuthContext` (client-side PBKDF2) is deprecated but remains in codebase (should be removed).

### 1.2 Key Architectural Strengths
- Password verification moved server-side (Cloud Function)
- PBKDF2 with 200,000 iterations (OWASP 2024 compliant)
- Constant-time comparison (`crypto.timingSafeEqual`)
- Generic error messages prevent username enumeration
- Firebase Custom Token flow properly implemented
- Custom Claims include all required authorization data

---

## 2. Cloud Functions Audit

### 2.1 Function-by-Function Analysis

| Function | Status | Findings |
|----------|--------|----------|
| `signInWithCustomAuth` | ✅ Passed | Proper validation, timing-safe comparison, username enumeration prevention, disabled account check, proper error codes |
| `createSystemUser` | ⚠️ Medium | Creates Firebase Auth user + Firestore doc atomically; **Race condition**: Firestore write could fail after Auth user created, leaving orphan Auth user |
| `updateSystemUser` | ⚠️ Medium | Updates both Auth and Firestore; **No transaction**: Partial failure could leave Auth/Firestore out of sync |
| `disableSystemUser` | ⚠️ High | Calls `revokeRefreshTokens` + updates status; **Critical**: ID tokens remain valid up to 1 hour after disable (Firebase limitation) |
| `syncCustomClaims` (trigger) | ✅ Passed | Triggers on relevant field changes; handles deletion; proper error logging |

### 2.2 Critical Findings

#### **CRITICAL-01: Disabled User Session Persistence (ID Token Window)**
- **Location:** `functions/src/index.ts:409` (`disableSystemUser` calls `revokeRefreshTokens`)
- **Issue:** `revokeRefreshTokens` invalidates *refresh tokens* only. Existing *ID tokens* (access tokens) remain valid for up to **1 hour** (Firebase default TTL).
- **Impact:** A disabled `Group Leader` or `Qitta Manager` can continue reading/writing Firestore data for up to 1 hour after disable.
- **Evidence:** Security Rules check `request.auth.token.status == 'نشط'` from Custom Claims. Claims update via trigger, but old ID tokens carry stale claims.
- **Mitigation:** Security Rules *also* check `isActiveUser()` which reads from token claims. No server-side token revocation for ID tokens exists in Firebase.
- **Recommendation:** Document this limitation. Consider short-lived Custom Tokens (not possible) or implement application-level check in critical operations.

#### **HIGH-02: Orphaned Firebase Auth Users on Create Failure**
- **Location:** `functions/src/index.ts:222-245` (`createSystemUser`)
- **Issue:** `auth.createUser()` succeeds, then `db.collection().doc().set()` fails → Firebase Auth user exists without Firestore document.
- **Impact:** Ghost accounts in Firebase Auth, potential login confusion, quota waste.
- **Recommendation:** Wrap in try/catch; on Firestore failure, call `auth.deleteUser(uid)` to clean up.

#### **HIGH-03: Auth/Firestore Sync Inconsistency on Update**
- **Location:** `functions/src/index.ts:272-371` (`updateSystemUser`)
- **Issue:** Multiple `auth.updateUser()` and `db.doc().update()` calls without transaction. Partial failure leaves inconsistent state.
- **Impact:** Email changed in Auth but not Firestore (or vice versa), password changed in one but not other.
- **Recommendation:** Use Firestore transaction for Firestore writes; implement compensating rollback for Auth operations on failure.

#### **MEDIUM-04: Missing Input Validation on `groupId`/`permissions`**
- **Location:** `functions/src/index.ts:156-168` (`createSystemUser`), `282-292` (`updateSystemUser`)
- **Issue:** `groupId` accepted for `fund_manager` role (ignored but not validated). `permissions` array not validated against known `PageId` values.
- **Impact:** Could store invalid group references or permission strings.
- **Recommendation:** Validate `groupId` exists in `groups` collection for non-manager roles. Validate `permissions` against `PageId` enum.

#### **MEDIUM-05: No Rate Limiting on `signInWithCustomAuth`**
- **Location:** `functions/src/index.ts:41-136`
- **Issue:** Callable function has no rate limiting. Vulnerable to credential stuffing / brute force.
- **Impact:** Attacker can try unlimited username/password combinations.
- **Recommendation:** Implement rate limiting via Firebase App Check + Cloud Function middleware (track attempts by IP/device).

#### **LOW-06: Error Messages Leak Internal Details**
- **Location:** `functions/src/index.ts:206-215` (email check in `createSystemUser`)
- **Issue:** Error "يوجد حساب مصادقة بهذا البريد الإلكتروني" reveals Firebase Auth backend structure.
- **Recommendation:** Use generic "اسم المستخدم مسجل مسبقاً" for all uniqueness conflicts.

### 2.3 App Check & Rate Limiting
- **Status:** ❌ **Not Configured**
- **Firebase App Check:** Not enabled in `firebase.json` or client config
- **Rate Limiting:** No middleware on Cloud Functions
- **Recommendation:** Enable App Check (reCAPTCHA Enterprise or custom provider) and implement per-IP rate limiting on sensitive functions.

---

## 3. Custom Claims Audit

### 3.1 Claims Structure (Verified in `syncCustomClaims` trigger)
```javascript
{
  role: "مدير الصندوق" | "رئيس المجموعة" | "مسؤول القطات",
  group_id: string | null,
  permissions: PageId[],
  status: "نشط" | "معطل"
}
```

### 3.2 Findings

| Aspect | Status | Details |
|--------|--------|---------|
| **Issuance Timing** | ✅ Passed | On `signInWithCustomAuth` (in custom token) + `syncCustomClaims` trigger on write |
| **Content Completeness** | ✅ Passed | Contains role, group_id, permissions, status |
| **Tamper Resistance** | ✅ Passed | Set via Admin SDK only; client cannot modify |
| **Update on Role Change** | ✅ Passed | Trigger detects `role` field change |
| **Update on Group Change** | ✅ Passed | Trigger detects `group_id` field change |
| **Update on Disable** | ✅ Passed | Trigger detects `status` field change |
| **Revocation on Disable** | ⚠️ High | `revokeRefreshTokens` called but **ID tokens valid up to 1 hour** |
| **Client Claim Sync** | ✅ Passed | `AuthContext.syncCustomClaims()` calls `getIdTokenResult(true)` on auth state change |
| **Stale Claims Handling** | ⚠️ Medium | Client forces token refresh if claims differ, but 1-hour window remains |

### 3.3 Critical Gap: ID Token Expiry Window
- **Finding:** Firebase ID tokens are JWTs with 1-hour expiry. Custom Claims are embedded in the token at issuance.
- **Scenario:** Admin disables user → `syncCustomClaims` updates claims to `status: "معطل"` → User's existing ID token still says `status: "نشط"` → Security Rules allow access until token expires (max 1 hour).
- **Current Mitigation:** None beyond `revokeRefreshTokens` (forces re-login on *next* token refresh).
- **Recommendation:** 
  1. Document as known limitation
  2. For high-security operations (payments, user management), add server-side verification via Cloud Function that re-checks `system_users` document status
  3. Consider reducing ID token TTL (not configurable in Firebase Auth)

---

## 4. Firestore Security Rules Audit

### 4.1 Collections Coverage Analysis

| Collection | Rules Exist | Coverage | Status |
|------------|-------------|----------|--------|
| `system_users` | ✅ | Read (admin/owner), Create (admin), Update (admin/owner restricted), Delete (deny) | ✅ Good |
| `groups` | ✅ | Read (admin/own group/qitta), Create/Update (admin), Delete (deny) | ✅ Good |
| `members` | ✅ | Read (admin/own group/qitta), Create/Update (admin), Delete (deny) | ✅ Good |
| `member_directory` | ✅ | Read (admin/qitta/own group), Create/Update (admin), Delete (deny) | ✅ Good |
| `year_configs` | ✅ | Read (all active), Create/Update (admin), Delete (deny) | ✅ Good |
| `member_subscriptions` (legacy) | ✅ | Read (admin/own group via join), Create/Update (admin) | ✅ Good |
| `dues` | ✅ | Read (admin/own group), Create/Update (admin), Delete (deny) | ✅ Good |
| `payments` | ✅ | Read (admin/own group), Create (admin + idempotency), Update (admin), Delete (deny) | ✅ Good |
| `cash_transactions` | ✅ | Read (admin/own group), Create (admin), Update/Delete (deny) | ✅ Good |
| `financial_transactions` | ✅ | Read/Create (admin only), Update/Delete (deny) | ✅ Good |
| `expenses` | ✅ | Read/Create/Update (admin only), Delete (deny) | ✅ Good |
| `qittat` | ✅ | Read/Create/Update (admin/qitta), Delete (deny) | ✅ Good |
| `qittat/{qittaId}/participants` | ✅ | Read/Create/Update (admin/qitta), Delete (deny) | ✅ Good |
| `marriage_aids` | ✅ | Read/Create/Update (admin only), Delete (deny) | ✅ Good |
| `fund_settings` | ✅ | Read (all active), Update (admin), Create/Delete (deny) | ✅ Good |
| `audit_logs` | ✅ | Read/Create (admin only), Update/Delete (deny) | ✅ Good |
| **`subscriptions`** | ❌ | **Missing entirely** | **HIGH** |
| **Default deny** | ✅ | `match /{document=**}` deny all | ✅ Good |

### 4.2 Critical Findings

#### **HIGH-07: Missing Rules for `subscriptions` Collection**
- **Location:** `firestore.rules` - No `match /subscriptions/{subId}` block
- **Context:** Permission matrix (line 49) lists `subscriptions` page for Fund Manager (CRUD) and Group Leader (Read-Only scoped).
- **Code Evidence:** `src/services/firestore.ts:294` has `listSubscriptions()` querying `member_subscriptions` (legacy), but new system may use `subscriptions` collection.
- **Impact:** If `subscriptions` collection exists or will be created, it falls to default deny (line 208-210) → Fund Manager cannot access, Group Leader cannot read.
- **Recommendation:** Add explicit rules for `subscriptions` collection matching `member_subscriptions` pattern.

#### **MEDIUM-08: Group Leader Can Read Own `system_users` Document (Redundant but Safe)**
- **Location:** `firestore.rules:52`
- **Rule:** `allow read: if (isAdminOrOwner(uid) || (isGroupLeader() && userUid() == uid)) && isActiveUser();`
- **Analysis:** `isAdminOrOwner(uid)` already includes `isOwner(uid)`. The `isGroupLeader() && userUid() == uid` is redundant but not harmful.
- **Recommendation:** Simplify to `allow read: if isAdminOrOwner(uid) && isActiveUser();`

#### **MEDIUM-09: Qitta Manager Access to `member_directory` and `groups`**
- **Location:** `firestore.rules:87` (`member_directory`), `firestore.rules:69` (`groups`)
- **Rule:** Qitta Manager can read both collections.
- **Permission Matrix:** Qitta Manager should **only** access `qittat` (line 137-148 of permissions-matrix.md).
- **Justification in Code:** `member_directory` used for participant selection in qittat (line 872-877 of firestore.ts). `groups` read may be unnecessary.
- **Recommendation:** Restrict `groups` read to Fund Manager + Group Leader only. Keep `member_directory` for Qitta Manager if required for participant picker.

#### **LOW-10: `isActiveUser()` Not Applied to All Admin-Only Collections**
- **Location:** `firestore.rules:158` (`expenses`), `firestore.rules:182` (`marriage_aids`), `firestore.rules:199` (`audit_logs`)
- **Issue:** These collections check `isFundManager()` but not `isActiveUser()`.
- **Impact:** A disabled Fund Manager could still access these collections (if ID token not expired).
- **Recommendation:** Add `&& isActiveUser()` to all admin-only rules for defense in depth.

#### **LOW-11: `year_configs` Read Allows All Authenticated Users**
- **Location:** `firestore.rules:96`
- **Rule:** `allow read: if isActiveUser();` (any role)
- **Permission Matrix:** Year configs visible to all roles (line 188) - **Aligned**.

### 4.3 Security Rules Test Results (Actual Run)
```
PASS 15/15 tests (11.365s)
✅ Unauthenticated user cannot read members
✅ Group Leader reads own group members
✅ Group Leader cannot read other group members
✅ Group Leader cannot update members
✅ Group Leader cannot create payments
✅ Qitta Manager can read qittat
✅ Qitta Manager cannot update subscriptions
✅ Qitta Manager cannot read system_users
✅ Fund Manager full access
✅ Disabled user cannot read members
✅ User cannot modify own role
✅ Fund Manager can create users
✅ Group Leader cannot create groups
✅ Fund Manager can update expenses
✅ Qitta Manager can update qitta participants
```

---

## 5. Permission Matrix Verification

### 5.1 Matrix vs. Implementation Comparison

| Operation | Fund Manager | Group Leader | Qitta Manager | Implementation Status |
|-----------|-------------|--------------|---------------|----------------------|
| **Read Members (own group)** | ✅ | ✅ | ✅ (directory) | ✅ Rules + Code |
| **Read Members (other groups)** | ✅ | ❌ | ❌ | ✅ Rules enforce |
| **Create/Update Members** | ✅ | ❌ | ❌ | ✅ Rules + Cloud Function |
| **Read Groups (own)** | ✅ | ✅ | ❌* | ⚠️ Rules allow Qitta (see MEDIUM-09) |
| **Create/Update Groups** | ✅ | ❌ | ❌ | ✅ Rules |
| **Read Subscriptions (own group)** | ✅ | ✅ | ❌ | ⚠️ Missing `subscriptions` rules (HIGH-07) |
| **Create Payments** | ✅ | ❌ | ❌ | ✅ Rules + Cloud Function |
| **Read Overdue/Dues (own group)** | ✅ | ✅ | ❌ | ✅ Rules (`dues` collection) |
| **Manage Qittat** | ✅ | ❌ | ✅ | ✅ Rules |
| **Marriage Aids** | ✅ | ❌ | ❌ | ✅ Rules |
| **Expenses** | ✅ | ❌ | ❌ | ✅ Rules |
| **Reports (scoped)** | ✅ | ✅ | ❌ | ✅ Client-side filtering |
| **Manage Users** | ✅ | ❌ | ❌ | ✅ Cloud Function + Rules |
| **Settings** | ✅ | ❌ | ❌ | ✅ Rules |
| **Change Own Password** | ✅ | ✅ | ✅ | ✅ AuthContext + Cloud Function |

*Note: Qitta Manager can read `groups` and `member_directory` via Rules (MEDIUM-09) but UI hides these pages.

### 5.2 Matrix Completeness: ✅ **Aligned** (with noted exceptions)

---

## 6. Security Testing Results

### 6.1 Automated Security Rules Tests (15 Tests - All Passed)
| # | Test | Result |
|---|------|--------|
| 1 | Unauthenticated user cannot read members | ✅ PASS |
| 2 | Group Leader reads own group members | ✅ PASS |
| 3 | Group Leader cannot read other group members | ✅ PASS |
| 4 | Group Leader cannot update members | ✅ PASS |
| 5 | Group Leader cannot create payments | ✅ PASS |
| 6 | Qitta Manager can read qittat | ✅ PASS |
| 7 | Qitta Manager cannot update subscriptions | ✅ PASS |
| 8 | Qitta Manager cannot read system_users | ✅ PASS |
| 9 | Fund Manager full access | ✅ PASS |
| 10 | Disabled user cannot read members | ✅ PASS |
| 11 | User cannot modify own role | ✅ PASS |
| 12 | Fund Manager can create system_users | ✅ PASS |
| 13 | Group Leader cannot create groups | ✅ PASS |
| 14 | Fund Manager can update expenses | ✅ PASS |
| 15 | Qitta Manager can update qitta participants | ✅ PASS |

### 6.2 Test Coverage Gaps (Not Tested)

| Collection/Operation | Missing Test Cases |
|---------------------|-------------------|
| `cash_transactions` | Read (admin/group), Create (admin) |
| `financial_transactions` | Read/Create (admin only) |
| `audit_logs` | Read/Create (admin only) |
| `fund_settings` | Read (all), Update (admin) |
| `year_configs` | Read (all), Create/Update (admin) |
| `marriage_aids` | Read/Create/Update (admin) |
| `qittat/{qittaId}/participants` subcollection | Read/Create/Update (admin/qitta) |
| `subscriptions` collection | **All operations** (HIGH-07) |
| Group Leader `dues`/`overdue` read | Read own group dues |
| Qitta Manager `member_directory` read | Read for participant picker |
| Disabled Fund Manager access | Verify admin collections blocked |
| Direct document access by ID | Bypass query-based rules |
| Concurrent permission changes | Race condition tests |

### 6.3 Client Build & Lint
- **Functions Build:** ✅ PASS (`npm run build` in functions/)
- **Client Lint:** ⚠️ **TypeScript errors in `node_modules/@vitejs/plugin-react`** (dependency issue, not project code)
- **Client Build:** Not tested (dev server only)

---

## 7. Vulnerabilities Summary

| ID | Severity | Title | Location | Status |
|----|----------|-------|----------|--------|
| CRITICAL-01 | **Critical** | Disabled user session persists up to 1 hour (ID token TTL) | `disableSystemUser` + Security Rules | **Open** |
| HIGH-02 | **High** | Orphaned Firebase Auth users on create failure | `createSystemUser` | **Open** |
| HIGH-03 | **High** | Auth/Firestore sync inconsistency on update | `updateSystemUser` | **Open** |
| HIGH-07 | **High** | Missing Security Rules for `subscriptions` collection | `firestore.rules` | **Open** |
| MEDIUM-04 | **Medium** | Missing input validation on groupId/permissions | `createSystemUser`, `updateSystemUser` | **Open** |
| MEDIUM-05 | **Medium** | No rate limiting on signInWithCustomAuth | `signInWithCustomAuth` | **Open** |
| MEDIUM-08 | **Medium** | Redundant Group Leader self-read rule | `firestore.rules:52` | **Open** |
| MEDIUM-09 | **Medium** | Qitta Manager over-privileged (groups, member_directory) | `firestore.rules:69,87` | **Open** |
| LOW-06 | **Low** | Error message leaks Firebase Auth structure | `createSystemUser:206-215` | **Open** |
| LOW-10 | **Low** | Missing `isActiveUser()` on admin-only collections | `firestore.rules:158,182,199` | **Open** |
| LOW-11 | **Low** | Legacy `CustomAuthContext` remains in codebase | `src/contexts/CustomAuthContext.tsx` | **Open** |

---

## 8. Files Requiring Fixes

### 8.1 Critical/High Priority
1. **`functions/src/index.ts`**
   - `createSystemUser`: Add cleanup on Firestore failure (delete Auth user)
   - `updateSystemUser`: Add compensating rollback for Auth operations
   - `disableSystemUser`: Document ID token window limitation
   - `signInWithCustomAuth`: Add rate limiting middleware

2. **`firestore.rules`**
   - Add `match /subscriptions/{subId}` rules (HIGH-07)
   - Add `&& isActiveUser()` to admin-only collections (LOW-10)
   - Restrict Qitta Manager from `groups` read (MEDIUM-09)
   - Simplify `system_users` read rule (MEDIUM-08)

### 8.2 Medium Priority
3. **`functions/src/index.ts`**
   - Validate `groupId` exists for non-manager roles
   - Validate `permissions` against `PageId` enum
   - Generic error for email/username conflicts

4. **`src/contexts/AuthContext.tsx`**
   - Remove deprecated `CustomAuthContext` import references (if any)

### 8.3 Low Priority
5. **`src/contexts/CustomAuthContext.tsx`** - Delete file (legacy)

6. **`functions/test/security-rules.test.ts`** - Add missing test cases (see Section 6.2)

---

## 9. Recommended Fixes

### 9.1 CRITICAL-01: Disabled User Session Window
```typescript
// In disableSystemUser - add documentation
// TODO: For high-security operations, implement Cloud Function that 
// re-verifies user status in system_users before allowing sensitive writes
```

### 9.2 HIGH-02: Orphaned Auth User Cleanup
```typescript
// In createSystemUser
try {
  const userRecord = await auth.createUser({...});
  await db.collection("system_users").doc(userRecord.uid).set(userData);
} catch (error) {
  // CLEANUP: Delete Auth user if Firestore write fails
  if (userRecord?.uid) {
    await auth.deleteUser(userRecord.uid).catch(() => {});
  }
  throw error;
}
```

### 9.3 HIGH-03: Update Consistency
```typescript
// In updateSystemUser - implement rollback pattern
const authUpdates = [];
try {
  if (updateData.email) { await auth.updateUser(uid, { email }); authUpdates.push('email'); }
  if (updateData.password) { await auth.updateUser(uid, { password }); authUpdates.push('password'); }
  if (updateData.disabled !== undefined) { await auth.updateUser(uid, { disabled }); authUpdates.push('disabled'); }
  await userRef.update(updateFields);
} catch (error) {
  // ROLLBACK: Attempt to revert Auth changes (best effort)
  // Log for manual intervention
  throw error;
}
```

### 9.4 HIGH-07: Subscriptions Rules
```javascript
// Add to firestore.rules
match /subscriptions/{subId} {
  allow read: if (isFundManager() ||
    (isGroupLeader() && 
     exists(/databases/$(database)/documents/members/$(resource.data.member_id)) &&
     get(/databases/$(database)/documents/members/$(resource.data.member_id)).data.group_id == userGroupId())
  ) && isActiveUser();
  allow create, update: if isFundManager() && isActiveUser();
  allow delete: if false;
}
```

### 9.5 MEDIUM-05: Rate Limiting
```typescript
// Add to signInWithCustomAuth
import { RateLimiter } from 'firebase-functions-rate-limiter'; // or custom implementation
const limiter = new RateLimiter({ maxRequests: 5, windowMs: 15 * 60 * 1000 }); // 5 per 15 min

export const signInWithCustomAuth = functions.https.onCall(async (data, context) => {
  const ip = context.rawRequest.ip;
  const allowed = await limiter.consume(ip);
  if (!allowed) {
    throwError("resource-exhausted", "محاولات كثيرة جداً. يرجى المحاولة لاحقاً.");
  }
  // ... rest of function
});
```

### 9.6 Enable App Check
```json
// firebase.json - add to hosting/functions config
"appCheck": {
  "debugToken": "DEBUG_TOKEN_FOR_LOCAL_TESTING"
}
```
Then enable in Firebase Console → App Check → Register app with reCAPTCHA Enterprise or Custom Provider.

---

## 10. Untestable Items

| Item | Reason | Risk |
|------|--------|------|
| Production Firebase Auth behavior | Cannot test against production without real project | Medium |
| ID token revocation timing | Firebase internal, cannot simulate exactly | High (CRITICAL-01) |
| Cloud Function cold start performance | Requires deployed functions | Low |
| App Check integration | Requires Firebase project configuration | Medium |
| Concurrent user load testing | Requires load testing infrastructure | Low |
| Audit log completeness | No audit_logs implementation in Functions yet | Medium |
| Migration script for existing users | Not implemented, requires production data | High (deployment blocker) |

---

## 11. Final Assessment

### Overall Security Posture: **GOOD** with **Critical Gaps**

| Category | Score | Notes |
|----------|-------|-------|
| Authentication Architecture | 9/10 | Modern, server-side verification, Custom Token flow correct |
| Cloud Functions Security | 6/10 | Critical gaps in error handling, consistency, rate limiting |
| Custom Claims Management | 7/10 | Correct structure, but ID token revocation window unresolved |
| Firestore Security Rules | 8/10 | Comprehensive, well-structured, missing `subscriptions` collection |
| Permission Matrix Enforcement | 8/10 | Aligned with design, minor over-privilege for Qitta Manager |
| Automated Testing | 7/10 | 15 tests pass, but significant coverage gaps |
| Defense in Depth | 8/10 | Client guards + Security Rules + Custom Claims + Cloud Functions |

### Deployment Readiness: **NOT READY FOR PRODUCTION**

**Blocking Issues:**
1. CRITICAL-01: Disabled user access window (document & mitigate)
2. HIGH-02: Orphaned Auth users on create failure
3. HIGH-03: Update inconsistency risk
4. HIGH-07: Missing `subscriptions` rules
5. Migration script for existing users not implemented

**Recommended Path:**
1. Fix all Critical/High issues in `functions/src/index.ts` and `firestore.rules`
2. Add missing Security Rules tests
3. Implement rate limiting + App Check
4. Build and test migration script in staging
5. Run full security test suite on Firebase Emulator
6. Deploy to staging, conduct penetration testing
7. Deploy to production with monitoring

---

## 12. Auditor Sign-off

**Independent Security Auditor**  
**Date:** 2026-11-25  
**Next Review:** After Critical/High fixes implemented  

> This audit was conducted independently without modifying application code. All findings are based on code review, automated security rules testing (15/15 passed), and architectural analysis. The auditor did not access production Firebase resources or create test accounts.