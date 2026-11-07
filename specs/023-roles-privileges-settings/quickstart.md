# Quickstart Validation Guide: Roles, Privileges, and General Settings with Impersonation

**Feature Branch**: `023-roles-privileges-settings`  
**Date**: 2026-11-05  

This document describes runnable end-to-end scenarios to validate the implementation of the General Settings navigation hub, Dynamic Privileges Matrix, Staff Role Assignments, and Admin Impersonation.

---

## 1. Prerequisites & Environment Setup

Ensure the local environment is running with Redis and ERPNext access configured in `.env.local`:
```bash
# Redis distributed cache & locks
REDIS_URL="redis://localhost:6379"

# ERPNext API credentials
ERPNEXT_URL="https://erpn.nutri-shift.com"
ERPNEXT_ADMIN_API_KEY="your-key"
ERPNEXT_ADMIN_API_SECRET="your-secret"

# NextAuth Secret
NEXTAUTH_SECRET="your-32-byte-secret"
```

Start the Next.js development server:
```bash
pnpm dev
```

---

## 2. Validation Scenarios

### Scenario 1: General Settings Navigation Hub & Sidebar Verification

**Objective**: Verify that "الإعدادات العامة والتحكم" is elevated to a main category in `AdminSidebar` with working nested sub-routes.

1. Open your browser and navigate to `http://localhost:3000/login`.
2. Sign in with an administrator account (`admin@nutri-shift.com`).
3. Observe the right-hand sidebar (`AdminSidebar`):
   - Notice the category header: **"الإعدادات العامة والتحكم"**.
   - Notice the primary item: **"الإعدادات العامة للعيادة"** with expandable sub-links:
     - `القيم الافتراضية والتشغيل` (`/admin/settings`)
     - `مصفوفة الأدوار والصلاحيات` (`/admin/settings/privileges`)
     - `إدارة الطاقم والأدوار` (`/admin/settings/staff`)
     - `سجل العمليات والأمان` (`/admin/settings/audit`)
4. Click each link in turn:
   - Each route renders cleanly without page refreshes, tabs re-querying, or hydration errors.
   - The active route is highlighted with the purple theme indicator in the sidebar.

---

### Scenario 2: Dynamic Role Privileges Matrix Modification

**Objective**: Verify that changing a role's permissions immediately updates authorization across the portal.

1. Navigate to `http://localhost:3000/admin/settings/privileges`.
2. Locate the **"الشؤون المالية والخزينة"** category in the matrix table.
3. Find the permission row: **"تنفيذ المرتجعات المالية وإلغاء القيود"** (`financial:refunds:execute`).
4. In the **"موظف الاستقبال"** (`receptionist`) column, toggle the switch from **ON** to **OFF**.
5. Click **"حفظ التغييرات"** at the bottom-right of the page.
6. **Expected Results**:
   - A success toast appears: *"تم حفظ وتحديث مصفوفة الصلاحيات بنجاح"*.
   - Redis cache key `auth:role_policies` is updated.
   - Open a private/incognito window, log in as `receptionist@nutri-shift.com`.
   - The "إصدار مرتجع" button on patient invoices is either hidden or disabled.
   - If the receptionist triggers the refund Server Action directly, it immediately throws `UnauthorizedError: Missing permission financial:refunds:execute`.

---

### Scenario 3: Admin Role Impersonation ("View As") & Safety Blocker

**Objective**: Verify that an administrator can impersonate another role, see the sticky warning banner, and be blocked from mutating security settings while impersonating.

1. Log in as an administrator (`admin@nutri-shift.com`).
2. Navigate to `http://localhost:3000/admin/settings/staff`.
3. In the quick impersonation toolbar or next to a staff member, click **"معاينة بصلاحية موظف استقبال"** (View as Receptionist).
4. **Expected Results**:
   - A prominent amber/gold sticky banner appears at the very top of the viewport:
     *"⚠️ وضع المحاكاة نشط: تتصفح حالياً بصلاحية [موظف الاستقبال - مكتب الاستقبال]. جميع الإجراءات مراقبة ومسجلة."*
   - An eye-catching red button **"إنهاء المحاكاة والعودة كمدير"** is present on the banner.
   - In the sidebar, administrative links (`/admin/settings/privileges`, `/admin/settings/staff`) disappear.
5. In the browser URL bar, attempt to force-navigate to `http://localhost:3000/admin/settings/privileges`.
   - **Expected**: Redirected back to `/admin/dashboard` with an alert: *"غير مصرح: لا يمكن تعديل الصلاحيات أثناء وضع المحاكاة"*.
6. Click **"إنهاء المحاكاة والعودة كمدير"** on the top banner:
   - The banner smoothly unmounts.
   - Full administrator permissions and sidebar links immediately reappear.

---

### Scenario 4: Security Audit Log Verification

**Objective**: Verify that all permission changes and impersonation sessions produce immutable audit records.

1. Navigate to `http://localhost:3000/admin/settings/audit`.
2. Inspect the latest audit entries:
   - An entry for `policy_updated`: shows which administrator altered `receptionist` permissions, including added/removed diff.
   - An entry for `impersonation_started`: shows administrator email, assumed role (`receptionist`), and timestamp.
   - An entry for `impersonation_ended`: shows the termination of the impersonation session.

---

### Scenario 5: Automated Verification Suite

Run the full automated test suite to verify zero regressions:

```bash
# Unit & integration tests for permissions and impersonation
pnpm test test/modules/auth/permissions.test.ts
pnpm test test/modules/auth/impersonation.test.ts

# Full verification gate (Mandatory)
pnpm lint && pnpm type-check && pnpm test && pnpm build
```

All commands must exit with code 0.
