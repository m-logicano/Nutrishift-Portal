# Feature Specification: Quick Medical Card Redesign ("الملف الطبي السريع")

**Feature Branch**: `015-quick-medical-card-redesign`  
**Created**: 2026-11-04  
**Status**: In Planning  
**Target Surfaces**:
- `src/components/admin/PatientQuickCardModal.tsx` (Quick Medical File Modal)
- `src/components/admin/LiveQueueBoard.tsx` (Caller invocation)
- `src/config/patient-quick-card.ts` (Centralized design tokens and localized copy)

---

## 1. Context & Problem Statement

The "الملف الطبي السريع" (`PatientQuickCardModal`) serves as the primary high-velocity patient inspection and control modal used by receptionists, nursing staff, and attending doctors from the Live Queue Board (`/admin/queue`).

### Current Deficiencies:
1. **Cramped Form Factor**: Restricted to `max-w-2xl` (672px), forcing vital clinical, audit, financial, and package data into narrow vertical strips with excessive scrolling.
2. **Dense Spatial Layout**: Microscopic typography (`text-[10px]`, `text-[11px]`), dense padding (`p-2`, `p-3`), and congested button clusters create visual fatigue during fast-paced clinical shifts.
3. **Monolithic Vertical Stacking**: Clinical controls, audit trails, active packages, and lifetime stats are stacked sequentially in a single column rather than utilizing modern, responsive multi-column or bento-grid layouts.
4. **Hardcoded UI Strings**: Inline Arabic strings scattered across the component without centralized config in violation of Constitution Principle II.

### Solution Overview:
Deliver a modern, elegant, spacious, executive clinical workstation modal (`max-w-4xl` to `max-w-5xl`) with generous spacing, refined emerald-slate visual hierarchy, modular bento layout for clinical and financial data, prominent tactile queue progression stepper, and 100% centralized configuration.

---

## 2. User Scenarios & Acceptance Criteria

### User Story 1 — Spacious Executive Header & Patient Identity (Priority: P1) 🎯 MVP

As an attending clinician or receptionist,  
I want the Quick Medical File modal to open in an expansive, elegant canvas with a prominent, readable patient header,  
So that I can immediately identify the patient, verify their tier/insurance, and access quick actions without eye strain.

**Acceptance Criteria**:
1. Modal geometry expands to `max-w-4xl lg:max-w-5xl` with smooth animated backdrop blur and responsive viewport height (`max-h-[90vh]`).
2. Header features a modern emerald-teal luxury aesthetic with generous padding (`p-6` to `p-7`):
   - Large patient monogram avatar (14x14) with subtle ring elevation.
   - High-contrast patient name typography (`text-xl sm:text-2xl font-black text-white`).
   - Monospace ERP patient ID chip with 1-click copy feedback.
   - Subscription Tier pill with luxury gold/amber accent.
   - Demographics row: Age, Gender, Phone, Insurance provider, and Policy Number clearly spaced with distinct icons.
3. Quick Action toolbar:
   - Dedicated WhatsApp button with direct link formatting (`wa.me`).
   - Prominent "الملف الطبي الشامل" (Full Medical Profile) button linking to `/admin/patients/[id]`.
   - Accessible close button with focus ring and smooth hover transition.

---

### User Story 2 — Modern Bento Layout for Clinical Operations & Audit (Priority: P1)

As a receptionist or doctor managing active patient flow,  
I want clinical queue controls and booking audit details arranged in clean, well-spaced, structured cards,  
So that I can transition patient states and review appointment audit telemetry effortlessly.

**Acceptance Criteria**:
1. In `max-w-4xl+` viewports, the Overview tab utilizes a spacious grid:
   - **Left / Main Column**:
     - **Active Visit Card**: Doctor name, service type, queue sequence token (`#N`), and live appointment status.
     - **Clinical Progression Stepper (Action Dock)**: Modern, tactile segmented controls for stage transitions (`تسجيل الحضور`, `إدخال للكشف`, `إنهاء الكشف`, `إلغاء / إعادة`). Larger touch targets (`h-11`), distinct active styling, and clear feedback loaders.
     - **Booking Audit Trail Card**: Cleanly spaced telemetry showing scheduled slot date/time, original booking token, actual check-in timestamp, and early/late variance pill.
   - **Right / Secondary Column**:
     - **Outstanding Debt & Financial Snapshot**: Prominent balance status with amber alert if outstanding debt exists.
     - **Patient Lifetime Metrics Card**: Total appointments, cumulative spend (EGP), and outstanding balance formatted with clean typography.
     - **Active Packages & Quotas**: Therapeutic package entitlements rendered as clean cards with remaining vs total quota chips and an "إصدار باقة" button.
2. In mobile/tablet viewports (`<1024px`), grid gracefully falls back to a clean single-column flow with generous spacing (`space-y-6`).

---

### User Story 3 — Spacious Financial Collection & Ledger View (Priority: P2)

As a clinic cashier or receptionist collecting visit fees,  
I want the Financial tab to present payment controls and historical invoices with generous breathing room,  
So that fee collection and receipt generation can be executed with zero visual friction.

**Acceptance Criteria**:
1. Switching to "المعاملات المالية والتحصيل" tab renders an expansive, well-padded payment panel.
2. `FinancialPaymentControl` renders within an elegant, elevated card with clear payment method selection and balance breakdown.
3. Recent ERPNext Invoices list renders with clear spacing, distinct status pills (مدفوع بالكامل vs متبقي), and formatted currency amounts.

---

### User Story 4 — Centralized Configuration & Quality Compliance (Priority: P2)

As a maintainer of the clinic portal,  
I want all UI copy, titles, and layout constants centralized in `src/config/patient-quick-card.ts`,  
So that the codebase strictly complies with Constitution Principle II (No Hardcoded Values) and passes all verification gates.

**Acceptance Criteria**:
1. Create `src/config/patient-quick-card.ts` containing all Arabic strings, status labels, tab definitions, and modal dimensions.
2. Eliminate all inline magic strings in `PatientQuickCardModal.tsx`.
3. Complete verification gate passes: `pnpm lint && pnpm type-check && pnpm test && pnpm build`.

---

## 3. Success Metrics

1. **Modal Canvas Expansion**: Modal width increased from 672px (`max-w-2xl`) to 896px–1024px (`max-w-4xl lg:max-w-5xl`), an increase of 33%–50% in usable horizontal canvas.
2. **Readability & Spacing**: Minimum button height increased to 40px–44px, base text size increased from `text-[10px]` to `text-xs`/`text-sm`, section gaps increased to 20px–24px.
3. **Zero Regressions**: All existing functionality (Check-in, Admit to Exam, Finish Exam, Issue Package, WhatsApp link, Financial payment, Lifetime stats) remains 100% operational.
4. **Clean Verification**: Zero lint warnings, zero type errors, all tests green, build succeeds.
