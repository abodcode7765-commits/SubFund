# Manual Staging Test Plan
**Project:** صندوق الإشراف (ذوي محسن)  
**Date:** 2026-11-25  
**Purpose:** Step-by-step manual testing on Firebase Staging after developer fixes BUG-001/002  

---

## Prerequisites (Must Complete Before Testing)

### 1. Firebase Staging Project Setup
- [ ] Create new Firebase project: `supervision-fund-staging`
- [ ] Enable Authentication (Email/Password provider)
- [ ] Enable Firestore Database
- [ ] Enable Cloud Functions (Node.js 20)
- [ ] Configure custom domain (optional)

### 2. Deploy Backend
```bash
# From project root
cd functions
npm run build
firebase deploy --only functions --project supervision-fund-staging

# Deploy Firestore Rules
firebase deploy --only firestore:rules --project supervision-fund-staging
```

### 3. Configure Frontend Environment
Create `.env.staging`:
```env
VITE_FIREBASE_API_KEY=your_staging_api_key
VITE_FIREBASE_AUTH_DOMAIN=supervision-fund-staging.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=supervision-fund-staging
VITE_FIREBASE_STORAGE_BUCKET=supervision-fund-staging.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id
VITE_USE_FIREBASE_EMULATOR=false
```

### 4. Build & Deploy Frontend
```bash
npm run build
firebase deploy --only hosting --project supervision-fund-staging
```

### 5. Create Test Accounts (via Firebase Console > Authentication)
| Role | Email | Password | Custom Claims (via Cloud Function) |
|------|-------|----------|-----------------------------------|
| Fund Manager | fm@staging.test | StagingPass123! | role: "مدير الصندوق", permissions: all |
| Group Leader | gl@staging.test | StagingPass123! | role: "رئيس المجموعة", group_id: "grp-1", permissions: [dashboard, members, groups, subscriptions, overdue, reports] |
| Qitta Manager | qm@staging.test | StagingPass123! | role: "مسؤول القطات", permissions: [qittat] |

**Note:** Use `createSystemUser` Cloud Function to create accounts with proper Firestore docs and Custom Claims.

### 6. Seed Official Members Data
- Run `handleImportOfficialMembers` from Users page as Fund Manager
- Verify 20 members created in Firestore `members` collection
- Verify all have `nationalId: ""` (empty per client request)

---

## Test Scenarios

### A. Authentication Tests

#### A.1 Login Page Load
- [ ] Navigate to staging URL
- [ ] Verify RTL layout (content right-aligned)
- [ ] Verify form fields: Username, Password, Toggle visibility, Submit
- [ ] Verify Arabic labels and placeholders
- [ ] **Expected:** Page loads without errors, RTL correct

#### A.2 Empty Validation
- [ ] Click "دخول" without entering credentials
- [ ] **Expected:** Error messages for both fields (Arabic)

#### A.3 Invalid Credentials
- [ ] Enter wrong username/password
- [ ] Click "دخول"
- [ ] **Expected:** Generic error "اسم المستخدم أو كلمة المرور غير صحيحة" (no user enumeration)

#### A.4 Valid Fund Manager Login
- [ ] Login as `fm@staging.test`
- [ ] **Expected:** Redirect to Dashboard, all 12 nav items visible

#### A.5 Valid Group Leader Login
- [ ] Login as `gl@staging.test`
- [ ] **Expected:** Redirect to Dashboard, only 6 nav items visible (dashboard, members, groups, subscriptions, overdue, reports)

#### A.6 Valid Qitta Manager Login
- [ ] Login as `qm@staging.test`
- [ ] **Expected:** Redirect to Dashboard, only 1 nav item visible (qittat)

#### A.6 Disabled Account
- [ ] Disable Group Leader via Fund Manager Users page
- [ ] Attempt login as Group Leader
- [ ] **Expected:** Error "هذا الحساب معطل حالياً"

#### A.7 Session Persistence
- [ ] Login as Fund Manager
- [ ] Close browser tab
- [ ] Reopen staging URL
- [ ] **Expected:** Still logged in (Firebase Auth session)
- [ ] Wait 1 hour (or reduce token TTL for testing)
- [ ] **Expected:** Auto-logout, redirect to login

#### A.8 Logout
- [ ] Click logout button
- [ ] **Expected:** Redirect to login, session cleared

---

### B. Members Tests

#### B.1 View Members (Fund Manager)
- [ ] Navigate to Members page
- [ ] **Expected:** Table with 20 members, all columns visible
- [ ] Verify search works (by name, national ID)
- [ ] Verify filter by group works
- [ ] Verify filter by status works
- [ ] Verify pagination (if >10 members)

#### B.2 View Members (Group Leader)
- [ ] Login as Group Leader
- [ ] Navigate to Members page
- [ ] **Expected:** Only members of own group (grp-1) visible
- [ ] Verify other groups' members NOT visible

#### B.3 Add Member (Fund Manager)
- [ ] Click "إضافة عضو"
- [ ] Fill: Name, National ID, Birth Date, Group, Status
- [ ] Click "حفظ البيانات"
- [ ] **Expected:** Success toast, member appears in table
- [ ] Verify in Firestore: `members` collection has new doc
- [ ] Verify `system_users` NOT created (member ≠ system user)

#### B.4 Edit Member (Fund Manager)
- [ ] Click edit on a member
- [ ] Change name, group, status
- [ ] Save
- [ ] **Expected:** Changes reflected in table and Firestore

#### B.5 Archive Member (Fund Manager)
- [ ] Click archive on active member
- [ ] Confirm
- [ ] **Expected:** Status changes to "موقوف", toast confirmation
- [ ] Verify in Firestore: `member_status = "موقوف"`
- [ ] Verify financial records preserved (payments, dues, qitta participations)

#### B.6 Restore Member (Fund Manager)
- [ ] Click restore on archived member
- [ ] **Expected:** Status changes to "نشط"

#### B.7 Member Details View
- [ ] Click on member row
- [ ] **Expected:** Detail view with tabs: Info, Subscriptions, Payments, Qittat, Marriage Aid
- [ ] Verify subscription data loads
- [ ] Verify payment history loads
- [ ] Verify qitta participations load
- [ ] Verify marriage aids load

#### B.8 Import Official Members
- [ ] Click "استيراد الأعضاء الرسميين"
- [ ] Click "بدء الاستيراد"
- [ ] **Expected:** Toast "تم استيراد 20 عضواً بنجاح"
- [ ] Verify 20 members in Firestore
- [ ] Run again → **Expected:** "تم تخطي 20 أعضاء مكررين" (idempotent)

---

### C. Groups Tests

#### C.1 View Groups (Fund Manager)
- [ ] Navigate to Groups page
- [ ] **Expected:** 5 groups visible with leader info

#### C.2 View Groups (Group Leader)
- [ ] Login as Group Leader
- [ ] Navigate to Groups page
- [ ] **Expected:** Only own group visible
- [ ] Verify cannot see other groups

#### C.3 Create Group (Fund Manager)
- [ ] Click "إضافة مجموعة"
- [ ] Fill: Name, Leader (member), Description
- [ ] Save
- [ ] **Expected:** Group appears in list
- [ ] Verify in Firestore: `groups` collection

#### C.4 Edit Group (Fund Manager)
- [ ] Change group leader, description
- [ ] Save
- [ ] **Expected:** Changes persisted

#### C.5 Assign Member to Group (Fund Manager)
- [ ] Edit member, change group
- [ ] Save
- [ ] **Expected:** Member moves to new group
- [ ] Verify Group Leader of new group can see member
- [ ] Verify Group Leader of old group CANNOT see member

---

### D. Subscriptions Tests

#### D.1 Year Configs (Fund Manager)
- [ ] Navigate to Settings > Years
- [ ] Verify existing year (1447h): Founding 100, Monthly 20, 12 months
- [ ] Add new year (1448h): Founding 150, Monthly 25
- [ ] **Expected:** Both years visible, independent configs

#### D.2 Create Dues (Fund Manager)
- [ ] Navigate to Subscriptions page
- [ ] Select year 1448h
- [ ] Click "إنشاء المستحقات"
- [ ] **Expected:** 20 members × (1 founding + 12 monthly) = 260 dues created
- [ ] Verify in Firestore: `dues` collection has 260 docs

#### D.3 Prevent Duplicate Dues
- [ ] Click "إنشاء المستحقات" again for same year
- [ ] **Expected:** No new dues created (idempotent check)

#### D.3 View Subscriptions (Fund Manager)
- [ ] **Expected:** Grid with all members, 12 months + founding
- [ ] Verify statuses: founding + 12 months

#### D.4 View Subscriptions (Group Leader)
- [ ] Login as Group Leader
- [ ] Navigate to Subscriptions
- [ ] **Expected:** Only own group members visible
- [ ] Verify cannot see other groups' members

#### D.5 Toggle Month Status (Fund Manager)
- [ ] Click a month cell for a member
- [ ] Cycle: متخلف → مسدد جزئياً → مسدد → متخلف
- [ ] **Expected:** Status changes, color updates
- [ ] Verify in Firestore: `member_subscriptions` updated

#### D.6 Partial Payment Amounts
- [ ] Set partial amount on a month cell
- [ ] **Expected:** Amount saved, status = "مسدد جزئياً"

---

### E. Payments Tests

#### E.1 Record Full Payment (Fund Manager)
- [ ] Navigate to Payments page
- [ ] Click "إضافة سداد"
- [ ] Select member, year, months (e.g., Jan-Mar)
- [ ] Enter amount = full due (founding + 3 months = 100 + 60 = 160)
- [ ] Select payment method, date
- [ ] Save
- [ ] **Expected:** Payment recorded, subscription months updated to "مسدد"
- [ ] Verify in Firestore: `payments` doc + `financial_transactions` + `cash_transactions`

#### E.2 Record Partial Payment
- [ ] Add payment for amount < due
- [ ] **Expected:** Months marked "مسدد جزئياً", remaining calculated
- [ ] Verify remaining balance correct

#### E.3 Record Multiple Payments
- [ ] Add second payment for same member/months
- [ ] **Expected:** Previous allocation adjusted, new total applied
- [ ] Verify no double-counting

#### E.4 Attempt Overpayment
- [ ] Try to pay more than remaining due
- [ ] **Expected:** Validation error "المبلغ المدفوع يتجاوز المتبقي"

#### E.5 Idempotency Test
- [ ] Submit same payment twice rapidly (double-click)
- [ ] **Expected:** Only one payment recorded (idempotency_key)

#### E.6 Payment Not Allowed (Group Leader)
- [ ] Login as Group Leader
- [ ] Navigate to Payments
- [ ] **Expected:** Page not accessible / no add button

#### E.7 Edit Payment (Fund Manager)
- [ ] Edit existing payment (change amount, method, notes)
- [ ] Save
- [ ] **Expected:** Previous financial impact reversed, new applied
- [ ] Verify running balance recalculated

#### E.8 Delete Payment (Fund Manager)
- [ ] Delete a payment
- [ ] **Expected:** Payment removed, subscriptions reverted, balance recalculated
- [ ] Verify cash_transaction also removed

---

### F. Overdue Tests

#### F.1 View Overdue (Fund Manager)
- [ ] Navigate to Overdue page
- [ ] **Expected:** List of members with remaining > 0
- [ ] Grouped by member + year
- [ ] Total remaining per member shown

#### F.2 View Overdue (Group Leader)
- [ ] Login as Group Leader
- [ ] **Expected:** Only own group members with overdue
- [ ] Cannot see other groups

#### F.3 Overdue Across Years
- [ ] Create dues for 1447h and 1448h
- [ ] Pay only 1447h
- [ ] **Expected:** Both years shown separately with their overdue amounts
- [ ] Verify 1447h overdue doesn't disappear when 1448h added

#### F.4 Overdue Status Accuracy
- [ ] Member with partial payment on founding
- [ ] **Expected:** Founding shows "مسدد جزئياً", remaining calculated
- [ ] Member with unpaid months
- [ ] **Expected:** Months show "متخلف" with correct amounts

---

### G. Qittat Tests

#### G.1 Create Qitta (Fund Manager)
- [ ] Navigate to Qittat page
- [ ] Click "إضافة قطة"
- [ ] Fill: Name, Reason, Amount 700, Distribution: Equal
- [ ] Select 7 participants from member picker
- [ ] Save
- [ ] **Expected:** Qitta created, 7 participants each 100 ر.س
- [ ] Verify sum = 700 exactly (no rounding loss)

#### G.2 Create Qitta (Qitta Manager)
- [ ] Login as Qitta Manager
- [ ] Create qitta: Amount 1000, 5 participants
- [ ] **Expected:** Success, each gets 200

#### G.3 Qitta Distribution Accuracy
- [ ] Create qitta: 1000 / 3 participants
- [ ] **Expected:** 333.34 + 333.33 + 333.33 = 1000.00 exactly
- [ ] Verify no floating-point errors (halala precision)

#### G.4 Custom Distribution
- [ ] Create qitta with Custom distribution
- [ ] Assign different amounts per participant
- [ ] **Expected:** Sum validated = total amount

#### G.5 Record Participant Payment (Qitta Manager)
- [ ] Open qitta details
- [ ] Click participant, record partial payment (50)
- [ ] **Expected:** Status = "دفع جزئياً", remaining = 50
- [ ] Record remaining 50
- [ ] **Expected:** Status = "سدد كامل المبلغ"

#### G.6 Qitta Completion
- [ ] Pay all participants in full
- [ ] **Expected:** Qitta status = "مكتملة"

#### G.7 Qitta Access Control
- [ ] Login as Group Leader
- [ ] Navigate to Qittat
- [ ] **Expected:** Page not accessible

#### G.8 Qitta Isolation from Fund Balance
- [ ] Record qitta payments
- [ ] **Expected:** Fund balance (expenses page) NOT affected by qitta payments
- [ ] Verify cash_transactions for qitta have category "qitta"

---

### H. Marriage Aid Tests

#### H.1 Create Marriage Aid (Fund Manager)
- [ ] Navigate to Marriage Aid page
- [ ] Click "إضافة معونة"
- [ ] Select member, amount 50000, due date
- [ ] Save
- [ ] **Expected:** Record created, status = "مستحقة"

#### H.2 Validation
- [ ] Try amount 0 or negative
- [ ] **Expected:** Validation error

#### H.3 Disburse Aid
- [ ] Click "صرف" on pending aid
- [ ] Confirm date
- [ ] **Expected:** Status = "تم الصرف", disbursement_date set
- [ ] Verify cash_transaction created (category: marriage_aid, direction: expense)

#### H.4 Prevent Double Disbursement
- [ ] Try to disburse again
- [ ] **Expected:** Button disabled / error

#### H.5 Reverse Disbursement
- [ ] Click "عكس الصرف"
- [ ] **Expected:** Status back to "مستحقة", disbursement_date cleared
- [ ] Cash transaction removed

#### H.6 Access Control
- [ ] Login as Group Leader / Qitta Manager
- [ ] Navigate to Marriage Aid
- [ ] **Expected:** Not accessible

---

### I. Expenses Tests

#### I.1 Record Expense (Fund Manager)
- [ ] Navigate to Expenses page
- [ ] Click "إضافة مصروف"
- [ ] Fill: Title, Reason, Category (ضيافة), Amount 5000, Date
- [ ] Save
- [ ] **Expected:** Expense recorded, running balance updated
- [ ] Verify cash_transaction created (category: general_expense)

#### I.2 Running Balance Accuracy
- [ ] Add income (payment): +10000
- [ ] Add expense: -3000
- [ ] Add expense: -2000
- [ ] **Expected:** Balance = 5000 (10000 - 3000 - 2000)
- [ ] Verify chronological order

#### I.3 Edit Expense
- [ ] Edit amount from 5000 to 7000
- [ ] **Expected:** Balance recalculated, all subsequent balances updated

#### I.4 Expense Categories
- [ ] Test all 5 categories: ضيافة، مساعدات عاجلة، تشغيل، صيانة، دعم أسري
- [ ] **Expected:** All work, filter by category works

#### I.5 Access Control
- [ ] Login as Group Leader / Qitta Manager
- [ ] Navigate to Expenses
- [ ] **Expected:** Not accessible

---

### J. Reports Tests

#### J.1 Generate All 11 Reports (Fund Manager)
For each report type:
- [ ] Select report type
- [ ] Set filters (year, group, date range)
- [ ] Click "إكسل" → **Expected:** .xlsx downloads, opens correctly
- [ ] Click "PDF" → **Expected:** .pdf downloads, opens correctly
- [ ] Verify Arabic text, RTL layout, correct totals

| Report | Verify |
|--------|--------|
| comprehensive | All data, cross-collection totals |
| members | 20 members, correct groups |
| member-statement | Single member, all financials |
| groups | 5 groups, member counts |
| annual-subs | Per member, per year totals |
| monthly-subs | Month-by-month breakdown |
| payments | All payments, filterable |
| overdue | Only members with remaining > 0 |
| expenses | Chronological, running balance |
| qittat | All qittas, participant details |
| marriage-aid | All aids, status breakdown |

#### J.2 Scoped Reports (Group Leader)
- [ ] Login as Group Leader
- [ ] Generate Members report
- [ ] **Expected:** Only own group members
- [ ] Generate Payments report
- [ ] **Expected:** Only own group payments

#### J.3 Qitta Manager Reports
- [ ] Login as Qitta Manager
- [ ] Generate Qittat report
- [ ] **Expected:** Full qittat data
- [ ] Try other reports → **Expected:** Not accessible

#### J.4 Export File Quality
- [ ] Open Excel: Verify RTL, Arabic headers, number formats
- [ ] Open PDF: Verify RTL, Arabic font, page breaks, tables

---

### K. Users & Permissions Tests

#### K.1 View Users (Fund Manager)
- [ ] Navigate to Users page
- [ ] **Expected:** 4 users (FM, GL, QM, maybe test users)
- [ ] Columns: Name, Username, Role, Group, Status, Permissions

#### K.2 Create User (Fund Manager)
- [ ] Click "إضافة مستخدم"
- [ ] Fill: Name, Username, Password, Role, Group, Permissions
- [ ] Save
- [ ] **Expected:** Success, user appears in list
- [ ] Verify in Firebase Auth: User exists
- [ ] Verify in Firestore: `system_users` doc with Custom Claims synced

#### K.3 Role-Based Permission Defaults
- [ ] Create Group Leader → **Expected:** Default permissions = [dashboard, members, groups, subscriptions, overdue, reports]
- [ ] Create Qitta Manager → **Expected:** Default permissions = [qittat]
- [ ] Create Fund Manager → **Expected:** All permissions

#### K.4 Qitta Manager Exclusivity
- [ ] Create second Qitta Manager
- [ ] **Expected:** First Qitta Manager loses `qittat` permission automatically
- [ ] Verify audit trail / toast notification

#### K.5 Edit User Permissions
- [ ] Edit Group Leader, add "payments" permission
- [ ] Save
- [ ] **Expected:** Custom Claims updated, user sees Payments page on next login

#### K.6 Toggle User Status
- [ ] Disable Group Leader
- [ ] **Expected:** Status = "معطل", Firebase Auth disabled, refresh tokens revoked
- [ ] Attempt login as disabled user → **Expected:** Error
- [ ] Re-enable → **Expected:** Login works

#### K.7 Self-Protection
- [ ] Login as Fund Manager
- [ ] Try to disable own account → **Expected:** Error "لا يمكنك تعطيل حسابك الخاص"
- [ ] Try to change own role → **Expected:** Not allowed in UI

#### K.8 Change Password (All Roles)
- [ ] Navigate to Settings
- [ ] Enter current + new password
- [ ] **Expected:** Success, Firebase Auth password updated, Firestore hash updated
- [ ] Logout, login with new password → **Expected:** Works

---

### L. Settings Tests

#### L.1 Fund Settings
- [ ] Navigate to Settings
- [ ] Modify: Fund Name, Sub Name, Currency, City
- [ ] Save
- [ ] **Expected:** Changes persisted, reflected in reports

#### L.2 Year Configs
- [ ] Add/edit year fees
- [ ] **Expected:** Changes affect new dues only, not historical

#### L.3 Notifications
- [ ] Toggle: Payment, Overdue, Marriage Aid
- [ ] Set reminder day
- [ ] **Expected:** Saved (UI only, backend not implemented)

#### L.4 Compact Tables
- [ ] Toggle on/off
- [ ] **Expected:** Table density changes

---

### M. Responsive / Mobile Tests

#### M.1 Mobile Viewport (iPhone 14 / 375px)
- [ ] Open DevTools device toolbar
- [ ] Select iPhone 14
- [ ] **Expected:** No horizontal overflow on any page
- [ ] MobileBottomNav visible (5 items for FM)
- [ ] Touch targets ≥ 44px
- [ ] Tables convert to cards or scroll horizontally

#### M.2 Tablet Viewport (iPad / 768px)
- [ ] **Expected:** Sidebar visible, MobileBottomNav hidden

#### M.3 Desktop Viewport (1920px)
- [ ] **Expected:** Full sidebar, no MobileBottomNav

---

### N. Error Handling Tests

#### N.1 Network Failure During Save
- [ ] Open DevTools > Network > Offline
- [ ] Try to add member
- [ ] **Expected:** Error toast, no data loss
- [ ] Go Online, retry → **Expected:** Success

#### N.2 Concurrent Edits
- [ ] Open same member in two tabs
- [ ] Edit in both, save first
- [ ] Save second → **Expected:** Conflict handling (last write wins or merge)

#### N.3 Cloud Function Failure
- [ ] Deploy broken function temporarily
- [ ] Trigger operation
- [ ] **Expected:** User-friendly error, no crash

#### N.4 Session Expiry During Operation
- [ ] Set token TTL short (if configurable)
- [ ] Wait for expiry during form fill
- [ ] Submit → **Expected:** Redirect to login, data preserved or clear error

---

## Verification Checklist (Post-Testing)

### Data Integrity
- [ ] All 20 official members in Firestore `members`
- [ ] All 4 system users in `system_users` with correct roles
- [ ] Dues created correctly for test years
- [ ] Payments recorded with idempotency keys
- [ ] Qitta amounts sum correctly (no rounding errors)
- [ ] Cash transactions match payments/expenses/qittas 1:1
- [ ] Running balance = sum(income) - sum(expenses)
- [ ] No orphaned documents (deleted = soft delete only)

### Security Verification
- [ ] Group Leader cannot access other group data
- [ ] Qitta Manager cannot access non-qittat collections
- [ ] Disabled users blocked at Security Rules level
- [ ] Custom Claims match Firestore `system_users`
- [ ] Rate limiting active on signIn
- [ ] Idempotency keys prevent duplicates

### UI/UX Verification
- [ ] All pages RTL correct
- [ ] Arabic text renders properly
- [ ] No horizontal overflow on mobile
- [ ] Touch targets ≥ 44px
- [ ] Loading states shown
- [ ] Error toasts in Arabic
- [ ] Success toasts in Arabic

---

## Sign-off

| Role | Name | Date | Signature |
|------|------|------|-----------|
| QA Engineer | | | |
| Developer | | | |
| Product Owner | | | |

---

## Notes
- All test data prefixed with `test-` or `staging-` where applicable
- Screenshots captured for each major flow
- Video recordings for critical flows (payment, qitta, reports)
- Any deviations from expected behavior logged as bugs with steps to reproduce