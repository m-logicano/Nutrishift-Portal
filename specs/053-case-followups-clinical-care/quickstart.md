# Quickstart & Verification Guide: Clinical Case Follow-ups Hub

**Feature**: `053-case-followups-clinical-care`  
**Date**: 2026-11-11  

---

## 1. Prerequisites & Setup

Ensure local environment is running with required mock/live ERPNext connections:
```bash
# Verify environment and build baseline
pnpm install
pnpm type-check
```

---

## 2. Validation Scenarios

### Scenario 1: Verify Information Architecture in Admin Sidebar
1. Log in as staff (Admin or Dietitian).
2. Open desktop sidebar or mobile drawer.
3. **Verify**:
   - `dailyOps` group displays:
     - Dashboard (`/admin/dashboard`)
     - Appointments Desk (`/admin/appointments`)
     - Live Queue (`/admin/queue`)
     - Patients (`/admin/patients`)
   - New `caseFollowups` ("متابعة الحالات") group displays:
     - Online Care (`/admin/online-care`)
     - Clinic Care (`/admin/clinic-care`)
     - Vitals & Measurements (`/admin/vitals`)

### Scenario 2: Online Care Sub-Navigation & Sessions
1. Navigate to `/admin/online-care/sessions`.
2. **Verify**:
   - Only appointments with `modality = 'online-care'` (or legacy `'Telehealth'`) appear.
   - Video call launch links (Google Meet) are visible for scheduled calls.
   - No clinic ticket sequence numbers (`A-01`) or physical room indicators appear.
   - Status transitions (Waiting Room, In Consultation, Completed, No-Show) update reactively and emit audit logs with real staff email.

### Scenario 3: Physical Clinic Care Hub & Branch Filtering
1. Navigate to `/admin/clinic-care/sessions`.
2. **Verify**:
   - Only appointments with `modality = 'physical-clinic'` (or legacy `'In-Clinic'`) appear.
   - Top bar displays Clinic Branch selector (e.g. `NutriShift Main Clinic`).
   - Cards display room assignments and queue sequence instead of Google Meet links.
   - Changing the branch filter immediately filters the active consultations.

### Scenario 4: Centralized Vitals & Measurements Ledger
1. Navigate to `/admin/vitals`.
2. **Verify**:
   - Chronological table loads recent vital signs entries across all facilities.
   - Risk badges render appropriately:
     - High Visceral Risk (`WHtR ≥ 0.60`) in red/amber.
     - Obesity classifications (Class I-III).
   - Click "تسجيل قياسات سريع" (Quick Vitals Capture) button.
   - Enter weight: 85 kg, height: 172 cm, waist: 95 cm.
   - Submit and verify the record computes BMI (28.7) and WHtR (0.55), saving to ERPNext `Vital Signs` and prepending to the ledger.

---

## 3. Automated Quality Gate

Before declaring completion, run:
```bash
pnpm lint && pnpm type-check && pnpm test && pnpm build
```
All checks must pass with zero errors.
