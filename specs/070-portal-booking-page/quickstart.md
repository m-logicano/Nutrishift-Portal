# Quickstart Validation Guide: 070-portal-booking-page

This guide documents runnable validation scenarios that prove the feature works end-to-end.

---

## Prerequisites & Environment Setup

1. **Start Development Server**:
   ```bash
   pnpm dev
   ```
   Ensure the application is running at `http://localhost:3001` (or your configured `PORT`).

2. **Verify Upstream Services**:
   - MariaDB / ERPNext mock or instance reachable.
   - Redis active or local mock available for slot leasing.

---

## Scenario 1: Unauthenticated Public Visitor Booking Flow

1. **Step**: Open `http://localhost:3001/book` in a private/incognito browser window.
2. **Verification Points**:
   - The page header renders the NutriShift brand logo, title ("نيوتري شيفت"), tagline, language switcher, and guest login CTA.
   - The background is the warm portal tone (`#F9F8F6`), not harsh slate-50.
   - The footer displays full clinic information, mission, and direct WhatsApp links.
   - The 4-step wizard stepper displays: "الطبيب المعالج", "نوع الخدمة", "الموعد المناسب", "بيانات المريض".
3. **Execution**:
   - Step 1: Click on Dr. Mahmoud Mostafa (or another active practitioner). Click "متابعة".
   - Step 2: Choose "كشف تغذية علاجية أونلاين" (or first available service). Click "متابعة".
   - Step 3: Pick a date with available slots. Click on an available green slot badge. Click "متابعة".
   - Step 4: Fill in patient name (`أحمد مصطفى`), valid phone (`01012345678`), select gender, and click "تأكيد وحجز الموعد".
4. **Expected Outcome**:
   - Screen transitions to the Confirmation Voucher displaying Queue Token `#X`, Appointment ID, pre-composed WhatsApp button, and Assessment intake CTA.

---

## Scenario 2: Authenticated Patient Profile Pre-fill

1. **Step**: Sign in to the portal as a registered patient, then navigate to `http://localhost:3001/book`.
2. **Verification Points**:
   - The header displays the patient's avatar and profile name.
   - Advance to Step 4 (Patient Details).
   - Patient Name, Phone, and Email are pre-filled automatically.
   - A badge notes that fields were populated from the active profile.
3. **Execution**:
   - Submit booking.
4. **Expected Outcome**:
   - Booking completes successfully and links to the patient's existing ERPNext record.

---

## Scenario 3: Deep-Link Parameter Pre-selection

1. **Step**: Navigate to:
   `http://localhost:3001/book?doctor=dr-mahmoud-mostafa&service=item-cons-01`
2. **Verification Points**:
   - The wizard initializes directly with Dr. Mahmoud Mostafa and the specified service selected.
   - The active view defaults to Step 3 (Calendar & Slot Picker), bypassing steps 1 and 2 seamlessly.

---

## Automated Verification Suite

Run the full verification gate from the command line:

```bash
pnpm lint
pnpm type-check
pnpm test
pnpm build
```

All 4 commands must pass with 0 errors and 0 warnings.
