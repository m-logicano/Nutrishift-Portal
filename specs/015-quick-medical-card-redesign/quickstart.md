# Quickstart & Verification Guide: Quick Medical Card Redesign

**Feature**: `015-quick-medical-card-redesign`  
**Target Surface**: `src/components/admin/PatientQuickCardModal.tsx` & `/admin/queue`  

---

## 1. Prerequisites & Setup

Ensure development server or test runner is available:
```bash
# Verify environment
pnpm install
```

---

## 2. Manual Visual Verification Scenarios

### Scenario 1: Expansive Modal Geometry & Executive Header
1. Navigate to `http://localhost:3001/admin/queue` in a browser.
2. Click on any patient name in the Waiting or In Examination column.
3. **Verify**:
   - The modal opens with a spacious `max-w-4xl` or `max-w-5xl` layout (measuring ~896px–1024px width on desktop).
   - Backdrop is softly blurred (`backdrop-blur-sm bg-black/60`).
   - Executive header renders with generous padding (`p-6` to `p-7`), large avatar, high-contrast name, tier badge, age/gender pills, and monospace ERP patient ID.
   - Quick action buttons ("واتساب" and "الملف الطبي الشامل") are clearly accessible with hover transitions.

### Scenario 2: Two-Column Bento Layout (Overview Tab)
1. In the open modal on the default "إجراءات الكشف والعيادة" tab:
2. **Verify Desktop Grid**:
   - **Left Column**: Displays the Active Appointment Card, the enlarged tactile Clinical Stepper dock (`h-11` buttons: تسجيل الحضور, إدخال للكشف, إنهاء الكشف), and the Booking Audit Trail card.
   - **Right Column**: Displays Debt Alert (if any), Lifetime Metrics (Total Visits, Spend, Balance), and Active Packages & Quotas with remaining entitlement chips.
3. Test button transitions:
   - Click "تسجيل الحضور" or "إدخال للكشف".
   - Notice immediate spinner feedback via `useTransition` and top toast notice confirming status change.

### Scenario 3: Spacious Financial Tab
1. Click the "المعاملات المالية والتحصيل" tab in the modal navigation.
2. **Verify**:
   - Tab transition is instantaneous.
   - `FinancialPaymentControl` renders in a spacious, padded card.
   - Recent ERPNext invoices render below with clear status pills and amounts.

---

## 3. Automated Verification Commands

Run the full quality gate to ensure zero regressions:
```bash
# 1. Type Check
pnpm type-check

# 2. Lint Check
pnpm lint

# 3. Unit & Integration Tests
pnpm test

# 4. Production Build Gate
pnpm build
```

**Expected Result**: All commands exit with code 0 and zero errors.
