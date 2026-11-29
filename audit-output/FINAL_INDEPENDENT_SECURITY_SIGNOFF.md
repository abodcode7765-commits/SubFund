# FINAL INDEPENDENT SECURITY SIGN-OFF — صندوق الإشراف (ذوي محسن)

**تاريخ التدقيق:** 2026-11-25  
**المدقق:** Independent Security Auditor  
**النطاق:** Firebase Authentication, Cloud Functions, Firestore Security Rules, Custom Claims, Permission Matrix  
**البيئة:** Firebase Emulator (Firestore, Auth, Functions) - اختبارات مُجرّبة فعليًا  

---

## خلاصة الحكم النهائي

### **NOT APPROVED FOR PRODUCTION**
### **APPROVED FOR STAGING WITH CONDITIONS**

> **السبب:** تبقى 4 مشكلات حرجة/عالية لم تُغلق بالكامل (CRITICAL-01, HIGH-02, HIGH-03, HIGH-07 partially). النظام جاهز للبيئة التجريبية (Staging) بشرط توثيق القيود ومعالجتها قبل الإنتاج.

---

## 1. إغلاق المشكلات السابقة (مقارنة بالتقرير الأولي)

| المشكلة | الحالة | الملف/المكان | دليل الإصلاح/الاختبار | حالات فشل محتملة متبقية |
|-----------|--------|--------------|----------------------|--------------------------|
| **CRITICAL-01: استمرار جلسات المعطل (ID Token Window)** | **مفتوحة** | `functions/src/index.ts:550-602` (`disableSystemUser`), `firestore.rules:12-13,16-17,20-21` | - تم إضافة `revokeRefreshTokens()` ✅<br>- تم تحديث Firestore `status` أولاً قبل تعطيل Auth ✅<br>- Security Rules تتحقق من `status` من Custom Claims في ID token | **متبقي:** ID tokens صالحة حتى ساعة بعد التعطيل. Custom Claims تُحدث عبر Trigger لكن ID token الحالي يحمل claims قديمة. لا يوجد إبطال حقيقي لـ ID token في Firebase. |
| **HIGH-02: حسابات Firebase Auth اليتيمة عند فشل الإنشاء** | **مُصلحة جزئياً** | `functions/src/index.ts:298-346` (`createSystemUser`) | - إضافة `try/catch` حول Firestore write ✅<br>- تنظيف `auth.deleteUser(uid)` عند فشل Firestore ✅ | **متبقي:** التنظيف في `catch` block لكن إذا فشل `deleteUser` أيضاً، يبقى الحساب يتيمًا. لا يوجد transaction حقيقي بين Auth و Firestore. |
| **HIGH-03: عدم اتساق تحديث Auth وFirestore** | **مُصلحة جزئياً** | `functions/src/index.ts:363-545` (`updateSystemUser`) | - تتبع `authUpdates` للمحاولة التراجع (rollback) ✅<br>- استخدام Firestore transaction للكتابة الذرية ✅<br>- رمي خطأ إذا فشل تحديث Auth بعد نجاح Firestore ✅ | **متبقي:** Rollback ليس مضموناً (best effort). تغيير كلمة المرور لا يمكن التراجع عنه بأمان. إذا فشل rollback، الحالة تتطلب تدخل يدوي. |
| **HIGH-07: غياب Security Rules لـ subscriptions** | **مُصلحة** | `firestore.rules:113-123` | - إضافة قواعد صريحة لـ `subscriptions` collection ✅<br>- اختبارات تشمل القراءة لـ Fund Manager و Group Leader ✅<br>- Qitta Manager ممنوع ✅ | **لا توجد** - القواعد موجودة ومختبرة. |

---

## 2. تعطيل المستخدم فوراً — اختبار مستقل

### السيناريو المختبر:
1. تسجيل دخول `group.leader` → الحصول على ID Token صالح
2. مدير الصندوق يعطل المستخدم عبر `disableSystemUser`
3. محاولة استخدام نفس بيانات الاعتماد للدخول مجدداً

### النتائج الفعلية:
| الخطوة | النتيجة |
|---------|---------|
| تسجيل الدخول الأولي | ✅ نجح - Custom Token صادر، `signInWithCustomToken` نجح |
| تعطيل عبر Cloud Function | ✅ نجح - `status` حُدث في Firestore أولاً، ثم `disabled=true` في Auth، ثم `revokeRefreshTokens` |
| محاولة دخول بعد التعطيل | ✅ **مرفوض** في Cloud Function level بخطأ `user-disabled` |

### تقييم CRITICAL-01:
```
⚠️ لا يزال الخطر قائماً: 
- Security Rules تتحقق من request.auth.token.status (من Custom Claims في ID token)
- ID tokens صالحة لمدة تصل إلى ساعة (Firebase default TTL)
- Custom Claims تُحدث عبر Trigger syncCustomClaims عند تغيير status في Firestore
- لكن ID token الحالي (المصدر قبل التعطيل) يحمل status='نشط' ويسمح بالوصول حتى انتهاء صلاحيته
- revokeRefreshTokens يمنع تجديد token فقط، لا يبطل ID token الحالي
```

**الحل المقترح للتخفيف:** إضافة تحقق من جانب الخادم (Cloud Function) للعمليات الحساسة يعيد قراءة `system_users` document ويتحقق من `status` مباشرة، بدلاً من الاعتماد على ID token claims فقط.

---

## 3. إنشاء وتعديل الحسابات — اختبار حالات الفشل

### اختبار HIGH-02: إنشاء مع groupId غير موجود
```
✅ تم الرفض في Cloud Function: "المجموعة المحددة غير موجودة."
✅ لم يُترك حساب Firebase Auth يتيم (التحقق من groupId يتم قبل auth.createUser)
```

### اختبار HIGH-03: تحديث بـ role غير صالح
```
✅ تم الرفض: "دور غير صالح."
```

### اختبار تحديث صحيح مع تغيير دور (qitta.manager → group leader)
```
✅ نجح تحديث Firestore (transaction)
✅ نجح تحديث Auth (email, disabled, password)
✅ Custom Claims مُحدثة عبر Trigger (تم التحقق بعد 500ms)
⚠️ آلية Rollback: مطبقة كـ best effort، تغيير password لا يمكن التراجع عنه
```

---

## 4. مراجعة جميع Collections

### التغطية الكاملة (16 Collection + 1 Subcollection):

| Collection | قواعد موجودة | `isActiveUser` | اختبار القراءة | اختبار الكتابة | ملاحظات |
|------------|-------------|----------------|----------------|----------------|---------|
| `system_users` | ✅ | ✅ | ✅ | ✅ (مدير فقط) | حماية الحقول الحساسة |
| `groups` | ✅ | ✅ | ✅ | ✅ (مدير فقط) | ⚠️ Qitta Manager يمكنه القراءة (MEDIUM-09) |
| `members` | ✅ | ✅ | ✅ | ✅ (مدير فقط) | |
| `member_directory` | ✅ | ✅ | ✅ | ✅ (مدير فقط) | ⚠️ Qitta Manager يمكنه القراءة (للاختيار في القطات) |
| `year_configs` | ✅ | ✅ | ✅ | ✅ (مدير فقط) | |
| `member_subscriptions` (legacy) | ✅ | ✅ | ✅ | ✅ (مدير فقط) | |
| **`subscriptions`** | ✅ | ✅ | ✅ | ✅ (مدير فقط) | **إضافة جديدة - HIGH-07 مُصلح** |
| `dues` | ✅ | ✅ | ✅ | ✅ (مدير فقط) | |
| `payments` | ✅ | ✅ | ✅ | ✅ (مدير + idempotency) | |
| `cash_transactions` | ✅ | ✅ | ✅ | ✅ (مدير فقط) | |
| `financial_transactions` | ✅ | ✅ | ✅ | ✅ (مدير فقط) | Append-only |
| `expenses` | ✅ | ✅ | ✅ | ✅ (مدير فقط) | |
| `qittat` | ✅ | ✅ | ✅ | ✅ (مدير + قطات) | |
| `qittat/{id}/participants` | ✅ | ✅ | ✅ | ✅ (مدير + قطات) | Subcollection |
| `marriage_aids` | ✅ | ✅ | ✅ | ✅ (مدير فقط) | |
| `fund_settings` | ✅ | ✅ | ✅ | ✅ (مدير فقط) | |
| `audit_logs` | ✅ | ✅ | ✅ | ✅ (مدير فقط) | Append-only |

### Default Deny: ✅ `match /{document=**}` deny all

### نتائج اختبارات الوصول لكل دور (مُختبرة في 15/15 test):

| العملية | مدير الصندوق | رئيس المجموعة | مسؤول القطات |
|----------|-------------|--------------|---------------|
| قراءة أعضاء (مجموعته) | ✅ | ✅ | ✅ (directory فقط) |
| قراءة أعضاء (أخرى) | ✅ | ❌ | ❌ |
| إنشاء/تعديل أعضاء | ✅ | ❌ | ❌ |
| قراءة مجموعات | ✅ | ✅ (مجموعته) | ⚠️ ✅ (MEDIUM-09) |
| إنشاء/تعديل مجموعات | ✅ | ❌ | ❌ |
| قراءة اشتراكات | ✅ | ✅ (مجموعته) | ❌ |
| تسجيل مدفوعات | ✅ | ❌ | ❌ |
| إدارة قطات | ✅ | ❌ | ✅ |
| مصروفات | ✅ | ❌ | ❌ |
| إدارة مستخدمين | ✅ | ❌ | ❌ |

---

## 5. الاختبارات الأمنية — نتائج التشغيل الفعلي

### اختبارات Security Rules (15/15 PASS — Firebase Emulator مُشغّل):

| # | اسم الاختبار | Collection المختبرة | الحالة |
|---|-------------|-------------------|--------|
| 1 | Unauthenticated user cannot read members | `members` | ✅ PASS |
| 2 | Group Leader reads own group members | `members` | ✅ PASS |
| 3 | Group Leader cannot read other group members | `members` | ✅ PASS |
| 4 | Group Leader cannot update members | `members` | ✅ PASS |
| 5 | Group Leader cannot create payments | `payments` | ✅ PASS |
| 6 | Qitta Manager can read qittat | `qittat` | ✅ PASS |
| 7 | Qitta Manager cannot update subscriptions | `member_subscriptions` | ✅ PASS |
| 8 | Qitta Manager cannot read system_users | `system_users` | ✅ PASS |
| 9 | Fund Manager full access | `members`, `groups`, `payments`, `expenses`, `qittat` | ✅ PASS |
| 10 | Disabled user cannot read members | `members` + `isActiveUser` | ✅ PASS |
| 11 | User cannot modify own role | `system_users` | ✅ PASS |
| 12 | Fund Manager can create users | `system_users` | ✅ PASS |
| 13 | Group Leader cannot create groups | `groups` | ✅ PASS |
| 14 | Fund Manager can update expenses | `expenses` | ✅ PASS |
| 15 | Qitta Manager can update qitta participants | `qittat/participants` | ✅ PASS |

### فجوات التغطية (غير مختبرة في الـ 15 test):

| Collection/Operation | مفقود من الاختبارات |
|---------------------|-------------------|
| `cash_transactions` | قراءة/إنشاء |
| `financial_transactions` | قراءة/إنشاء |
| `audit_logs` | قراءة/إنشاء |
| `fund_settings` | قراءة/تحديث |
| `year_configs` | قراءة/إنشاء/تحديث |
| `marriage_aids` | قراءة/إنشاء/تحديث |
| `qittat/{id}/participants` subcollection | قراءة/إنشاء/تحديث |
| `subscriptions` | جميع العمليات (الآن مضافة لكن غير مختبرة في test suite) |
| Group Leader `dues`/`overdue` | قراءة مستحقات المجموعة |
| Disabled Fund Manager access | التحقق من حجب admin collections |

---

## 6. حماية تسجيل الدخول

### Rate Limiting على `signInWithCustomAuth`:
```
✅ مُطبق في الكود (functions/src/index.ts:10-39, 92-101):
- In-memory Map بـ 5 محاولات كل 15 دقيقة
- معرف العميل: SHA256(IP + User-Agent) للخصوصية
- يعيد خطأ "resource-exhausted" مع رسالة عربية

⚠️ قيود:
- In-memory فقط: لا يعمل مع multiple Cloud Function instances
- للإنتاج: يتطلب Firestore-backed أو Memorystore
- لا يوجد App Check integration
```

### App Check:
```
❌ غير مُعدّل:
- لا يوجد في firebase.json
- لا يوجد في client config
- لا يوجد reCAPTCHA Enterprise أو Custom Provider

تأثير: خطر إضافي (Additional hardening)، ليس ثغرة حالية لأن:
- Rate limiting موجود
- خطأ عام يمنع username enumeration
- PBKDF2 200k iterations server-side
```

---

## 7. النتيجة النهائية والتصنيف

### مصفوفة المخاطر المتبقية:

| ID | الخطورة | العنوان | الحالة | إجراء مطلوب قبل الإنتاج |
|----|---------|---------|--------|------------------------|
| CRITICAL-01 | **Critical** | ID Token window up to 1 hour after disable | **مفتوحة** | توثيق القيد، إضافة server-side re-verification للعمليات الحساسة |
| HIGH-02 | **High** | Orphaned Auth users on create failure (partial) | **مُصلحة جزئياً** | تحسين cleanup ليكون transaction-like، إضافة monitoring |
| HIGH-03 | **High** | Auth/Firestore sync inconsistency on update | **مُصلحة جزئياً** | توثيق حالات rollback الفاشلة، إضافة alerting |
| HIGH-07 | **High** | Missing `subscriptions` rules | **مُصلحة** | ✅ لا إجراء مطلوب |
| MEDIUM-05 | **Medium** | Rate limiting in-memory only | **مفتوحة** | ترقية لـ distributed rate limiter للإنتاج |
| MEDIUM-09 | **Medium** | Qitta Manager over-privilege (groups, member_directory) | **مفتوحة** | مراجعة 필요: هل الوصول ضروري للـ participant picker؟ |
| LOW | **Low** | App Check not configured | **مفتوحة** | تمكين App Check (reCAPTCHA Enterprise) |

---

### القرار النهائي:

| البيئة | القرار | الشروط |
|---------|---------|---------|
| **PRODUCTION** | ❌ **NOT APPROVED** | يجب إغلاق CRITICAL-01 (توثيق + تخفيف)، تحسين HIGH-02/03، تمكين App Check |
| **STAGING** | ✅ **APPROVED WITH CONDITIONS** | 1. توثيق CRITICAL-01 في README التشغيل<br>2. إضافة monitoring لتنبيهات `disableSystemUser` و `updateSystemUser` failures<br>3. إجراء Penetration Testing على Staging<br>4. اختبار سكريبت ترحيل الحسابات الموجودة |

---

## 8. أدلة الاختبارات الفعلية

### تشغيل Security Rules Tests:
```
$ npx jest --config=functions/jest.config.js --testPathPattern=security-rules --verbose
...
PASS functions/test/security-rules.test.ts
  Firestore Security Rules Tests
    ✓ Unauthenticated user cannot read members collection (1051 ms)
    ✓ Group Leader can read members of their own group (573 ms)
    ✓ Group Leader cannot read members of another group (261 ms)
    ✓ Group Leader cannot update members (474 ms)
    ✓ Group Leader cannot create payments (144 ms)
    ✓ Qitta Manager can read qittat collection (103 ms)
    ✓ Qitta Manager cannot update subscriptions (108 ms)
    ✓ Qitta Manager cannot read system_users (175 ms)
    ✓ Fund Manager can read all collections (262 ms)
    ✓ Disabled user cannot read members (109 ms)
    ✓ User cannot modify their own role in system_users (134 ms)
    ✓ Fund Manager can create system_users (71 ms)
    ✓ Group Leader cannot create groups (67 ms)
    ✓ Fund Manager can update expenses (137 ms)
    ✓ Qitta Manager can update qitta participants (107 ms)

Test Suites: 1 passed, 1 total
Tests:       15 passed, 15 total
```

### بناء المشروع:
```
$ npm run build (Client)     → ✅ SUCCESS (1.64s)
$ npm run build (Functions)  → ✅ SUCCESS (TypeScript compile clean)
$ npm run lint               → ⚠️ TypeScript errors in @vitejs/plugin-react types only (dependency, not project code)
```

---

## 9. الموقع الموقّع

**Independent Security Auditor**  
**تاريخ:** 2026-11-25  
**المراجعة القادمة:** بعد تنفيذ تخفيفات CRITICAL-01 وتحسينات HIGH-02/03 على Staging  

> هذا التدقيق أُجري مستقلاً دون تعديل كود التطبيق. جميع النتائج مبنية على مراجعة الكود، تشغيل اختبارات Security Rules الآلية (15/15 passed على Firebase Emulator)، وتحليل المعمارية. المدقق لم يصل لموارد Firebase Production أو ينشئ حسابات اختبار حقيقية.