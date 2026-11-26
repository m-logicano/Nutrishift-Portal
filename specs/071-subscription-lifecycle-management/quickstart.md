# Quickstart & Verification Guide: Subscription Lifecycle & Decoupling

**Feature**: `071-subscription-lifecycle-management`  
**Date**: 2026-11-15  

---

## Prerequisites

1. Running local services: Redis (`localhost:6379`), ERPNext sandbox / mock environment.
2. Verified configuration in `.env.local`:
   ```env
   NEXT_PUBLIC_BUSINESS_WEBSITE_URL="https://nutri-shift.com"
   ```

---

## Validation Scenario 1: Marketing Decoupling & DRY Compliance

**Goal**: Verify that redundant package marketing cards are removed from the portal and replaced with a clean CTA pointing to `Nutrishift-Business-Website`.

1. Run the local dev server:
   ```bash
   pnpm dev
   ```
2. Navigate to `http://localhost:3000` (Patient Portal).
3. **Verify**:
   - The former redundant marketing package cards are no longer rendered.
   - An engaging **Marketing Redirect Banner** (`MarketingRedirectBanner`) appears with text: "استكشف تفاصيل باقاتنا العلاجية على موقعنا الرسمي".
   - Clicking the CTA opens `${NEXT_PUBLIC_BUSINESS_WEBSITE_URL}/packages` in a new browser tab with tracking UTM tags.

---

## Validation Scenario 2: Patient Active Subscription Dashboard & Telemetry

**Goal**: Verify authenticated subscribers see their active tier, countdown pill, and quota meters.

1. Log in as an authenticated patient with an active `vip` subscription.
2. View the home portal dashboard.
3. **Verify**:
   - Card title displays: `باقة الرعاية الشاملة VIP`.
   - Status badge displays: Emerald / Gold `نشطة`.
   - Countdown pill displays: `ينتهي خلال X أيام`.
   - AI Nutritionist progress bar shows `1,000 / 5,000 توكن مستخدم اليوم`.
   - WhatsApp SLA badge displays: `دعم طبي خلال 24 ساعة`.
   - Action buttons "ترقية الباقة" and "تجديد" function cleanly.

---

## Validation Scenario 3: Admin Manual Payment Review & One-Click Activation

**Goal**: Verify admin review of InstaPay/Vodafone Cash receipts and instant ERPNext activation.

1. As a patient, submit a manual payment via `ManualPaymentModal` (e.g. 2,900 EGP for VIP 1 Month via InstaPay).
2. Log in as staff/admin and navigate to:
   `http://localhost:3000/admin/subscriptions/pending`
3. **Verify**:
   - The submission appears in the "طلبات بانتظار المراجعة" queue with patient name, amount, method, and transaction reference.
   - Click "مراجعة واعتماد" (Review & Approve).
   - In the confirmation modal, confirm duration (e.g., 1 month).
   - Click "تأكيد وتفعيل الاشتراك".
4. **Outcome**:
   - Request updates to `approved`.
   - ERPNext `Patient` record updates with `custom_subscription_tier = 'vip'` and `custom_subscription_expires_at = 'YYYY-MM-DD 23:59:59'`.
   - ERPNext `Sales Invoice` and `Payment Entry` are created under `Global Digital Platform - NS` crediting `4170`.
   - Notification is enqueued in BullMQ for WhatsApp/Email delivery.

---

## Validation Scenario 4: Doctor Shift Cockpit & Queue Card Telemetry

**Goal**: Verify doctors see accurate subscription badges and urgency warnings on patient cards.

1. Navigate to Doctor Shift Cockpit (`/admin/doctor/cockpit`) or Reception Appointments (`/admin/appointments`).
2. Observe patient queue cards:
   - **Active VIP Patient**: Displays Gold VIP badge with `نشط (18 يوم)`.
   - **Expiring Soon Patient ($\le 7$ days)**: Displays Amber badge with pulsing warning dot `ينتهي قريباً (3 أيام)`.
   - **Expired Patient**: Displays Rose Red badge `اشتراك منتهي`.
   - **Free Patient**: Displays Slate Gray badge `حساب مجاني`.
3. Click patient name to open `PatientQuickCardModal`.
4. **Verify**: The "الاشتراك والرعاية" tab displays complete subscription lifecycle history and validity dates.

---

## Validation Scenario 5: Full Automated Quality Gate

Run the repository verification command:
```bash
pnpm lint && pnpm type-check && pnpm test
```
All checks must pass with zero warnings or errors.
