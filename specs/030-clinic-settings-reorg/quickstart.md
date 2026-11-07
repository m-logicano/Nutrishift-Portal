# Quickstart & Verification Guide: Clinic Settings Reorganization

**Feature ID**: 029  
**Feature Branch**: `029-clinic-settings-reorg`  

---

## 1. Prerequisites
- Node.js 20+
- pnpm 9+
- Redis running on `127.0.0.1:6379`
- ERPNext instance accessible via credentials configured in `.env`

---

## 2. Navigating the Reorganized Settings Views

Open your browser to the Nutrishift Admin Portal:
```
http://localhost:3000/admin/settings
```

### Verification Scenarios:

#### Scenario A: Root Redirect & Sub-Navigation Tabs
1. Navigate to `/admin/settings`.
2. Confirm the server automatically redirects to `/admin/settings/general` (or renders the general clinic profile view).
3. Observe the redesigned `SettingsNavTabs` header:
   - Categorized domain groups:
     - 🏢 **الهوية والتشغيل**: الملف التعريفي (`/general`), صالة الانتظار (`/queue-display`), سياسات الحجز (`/booking-policies`), العملات (`/currencies`).
     - 👥 **الطاقم والصلاحيات**: الصلاحيات (`/privileges`), الطاقم (`/staff`), العطلات (`/holidays`).
     - 🔒 **الأمان والنظام**: سجل الأمان (`/audit`), بوابات الربط (`/integrations`), ملف التكوين (`/system`).

#### Scenario B: Clinic Profile Editing & Persistence
1. Navigate to `/admin/settings/general`.
2. Update the clinic address or primary contact phone.
3. Click "حفظ الملف التعريفي".
4. Refresh the page to confirm values persisted in Redis and ERPNext Note.

#### Scenario C: Dedicated Waiting Room & TV Signage Studio
1. Navigate to `/admin/settings/queue-display`.
2. Update the Marquee title to: `تنبيهات هامة لمرضى نوتري شيفت`.
3. Add a new announcement item with category `urgent` and text `يرجى التوجه لغرفة القياسات فور سماع رقمك`.
4. Click "حفظ إعدادات الصالة والشاشات".
5. Click "فتح شاشة التلفزيون" and verify the new announcement appears in the live marquee ticker at `/display/queue`.

#### Scenario D: Currencies & Multi-Currency FX Rates
1. Navigate to `/admin/settings/currencies`.
2. Verify the base currency displays `EGP`.
3. Update the `USD` exchange rate to `51.5`.
4. Click "حفظ أسعار الصرف".
5. Verify success feedback and persisted rate.

#### Scenario E: System Integrations & Diagnostics
1. Navigate to `/admin/settings/integrations`.
2. Confirm live status indicators for ERPNext API and Redis.
3. Navigate to `/admin/settings/system`.
4. Click "إعادة المزامنة وتحديث الذاكرة المؤقتة" (Re-sync Note from ERPNext).
5. Verify JSON schema displays with updated timestamp.

---

## 3. Automated Verification Gate

Run the mandatory quality verification suite:

```bash
pnpm lint
pnpm type-check
pnpm test
pnpm build
```

All commands must exit with code `0`.
