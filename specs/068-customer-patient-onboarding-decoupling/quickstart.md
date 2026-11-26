# Quickstart: Customer Registration & Patient Onboarding Decoupling

**Feature**: `068-customer-patient-onboarding-decoupling`  
**Date**: 2026-11-15  

---

## Validation Scenarios

### Scenario 1: New Registration Remains Customer (No PAT- ID)

1. **Register** a new user account via Credentials or Google Auth.
2. **Observe**:
   - The user session has `kind: 'customer'` and `patient_id: ''`.
   - The user lands on `CustomerWelcomeHub` with the welcome banner, digital books access, and product showcase.
   - Clinical tabs (vital signs, measurement logging, medical files) are not visible.
   - The Sign Out button works properly.

---

### Scenario 2: Apply as Patient & Free Tier Activation

1. On `CustomerWelcomeHub`, click **"التقديم لفتح وتفعيل الملف الطبي كـ مريض (مجاناً)"**.
2. Complete the profile form:
   - Name: "أحمد محمود"
   - Sex: "ذكر" (Male)
   - Date of Birth: "1990-05-15"
   - Mobile: "01012345678"
   - Country: "مصر"
3. Click **"تأكيد وفتح الملف الطبي"**.
4. **Observe**:
   - The server creates an ERPNext Patient record linked to the Customer with `custom_subscription_tier: 'free'`.
   - A success message shows the assigned medical file ID (e.g. `PAT-2026-00042`).
   - The page reloads and immediately loads `UnifiedPortalApp` as an official patient on the free tier.

---

### Scenario 3: Verify Plan Banner Removal

1. As an active patient, open the Packages tab (`tab-packages`).
2. **Observe**:
   - The redundant div `<div className="gh-active-plan-banner">` with "عضوية المتابعة وتظبيط المقاسات" is completely absent.

---

### Scenario 4: Verify Subscriptions & Receipts Tabs

1. In `tab-packages`, navigate to the card titled `"سجل الاشتراكات والفواتير المعتمدة"`.
2. Click **"الاشتراكات وخطط الرعاية"**:
   - Shows active subscription details (e.g. "باقة المتابعة الأساسية والملف الطبي المجاني" on the free tier) with status "نشط ومعتمد ✓" and an upgrade button.
3. Click **"الفواتير والإيصالات المعتمدة"**:
   - Shows the verified invoices table and the "معاينة 📄" button to view tax receipts.
