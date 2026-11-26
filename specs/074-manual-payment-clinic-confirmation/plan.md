# Implementation Plan: 074-manual-payment-clinic-confirmation

**Branch**: `074-manual-payment-clinic-confirmation` | **Date**: 2026-11-15 | **Spec**: [spec.md](file:///c:/wamp64/www/Nutrishift-Portal/specs/074-manual-payment-clinic-confirmation/spec.md)

**Input**: User request to correct public booking confirmation semantics (confirmation is issued by clinic, not patient), introduce advance manual payments for physical Egyptian clinic visits as proof of patient certainty, dynamically configure manual payment channels in settings, and plan the complete reception review and confirmation workflow.

---

## Summary

This feature resolves the inverted confirmation messaging on `http://localhost:3001/book`, introduces a dynamic manual payment channel subsystem (InstaPay, Vodafone Cash, Bank Transfer) configured via clinic settings, enables patients to submit advance payment proofs to guarantee their booking, and provides clinic receptionists with a one-click verification and confirmation workflow that creates ERPNext invoices and confirms appointments in real-time.

---

## Technical Context

**Language/Version**: TypeScript 5.x / Next.js 16 (App Router) / React 19  
**Primary Dependencies**: `zod`, `@hookform/resolvers`, `lucide-react`, `@radix-ui/react-dialog`, `server-only`  
**Storage**: ERPNext v15 Healthcare (MariaDB) for appointments, sales invoices, and payment entries; Redis 6379 for clinic settings cache, slot locks, and 30-day payment proof records  
**Testing**: Vitest (`pnpm test`) for unit and integration testing of schemas, calculators, and actions  
**Target Platform**: Web application (Responsive desktop & mobile for clinic portal and public booking)  
**Project Type**: Full-stack Next.js healthcare portal with ERPNext backend  
**Performance Goals**: <50ms Redis payment proof retrieval, zero blocking calls on public booking voucher  
**Constraints**: Zero hardcoded payment credentials or strings; strict compliance with Constitution Principle IV (Non-Destructive ERPNext Integration)  
**Scale/Scope**: All Egypt physical clinic bookings, multi-channel manual payment configuration, reception desk audit  

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Requirement | Plan Compliance | Status |
|---|---|---|---|
| **I. Fail Loud** | Never silent fallbacks; surface all validation and API errors immediately | All payment proof submissions, settings updates, and verification actions validate strictly via Zod and return typed `{ success: false, error: string }` errors with explicit toasts. | **PASS** |
| **II. No Hardcoded Values** | Centralized configuration & copy | All UI copy resides in `src/copy/appointments.ts` and `src/copy/settings.ts`. All payment accounts and numbers reside in `ClinicDefaults.manualPaymentSettings`. | **PASS** |
| **III. Plan Before Act** | Documented alignment before execution | Full Spec, Research, Data Model, Contracts, and Plan created prior to code modifications. | **PASS** |
| **IV. Non-Destructive External Integration** | Open/Closed for vendor systems; no mutating ERPNext core schemas | Payment proofs are indexed in Redis. ERPNext uses standard `custom_confirmation_status`, `custom_payment_status`, and native `Sales Invoice`/`Payment Entry` DocTypes. | **PASS** |
| **V. SOLID & View-Component Separation** | Reusable components decoupled from full-screen view state | Presentation components in `src/components/`, server actions in `src/actions/`, and domain types in `src/modules/`. | **PASS** |
| **VI. Strict Type Safety** | `strict: true`, no `any`, Zod boundary validation | All server action payloads and Redis objects are validated with strict Zod schemas. Zero `any`. | **PASS** |
| **VII. Test-Driven Verification** | Automated tests before completion | Unit and contract tests for payment proof validation, status transitions, and reception approval actions. | **PASS** |

---

## Project Structure

### Documentation (this feature)

```text
specs/074-manual-payment-clinic-confirmation/
├── spec.md              # Requirements and prioritized user stories
├── research.md          # Technical decisions and rationale
├── data-model.md        # Domain entities, schemas, and state transitions
├── contracts/           # Server action schemas and typed responses
│   ├── manual-payment-settings.contract.ts
│   ├── submit-payment-proof.contract.ts
│   └── verify-payment-proof.contract.ts
├── quickstart.md        # End-to-end runnable validation scenarios
└── plan.md              # This implementation plan
```

### Source Code Impact & File Layout

```text
src/
├── actions/
│   ├── admin.ts                          # Add verifyAppointmentPaymentProofAction & rejectAppointmentPaymentProofAction
│   └── public-booking.ts                 # Add submitAppointmentPaymentProofAction
├── components/
│   ├── admin/
│   │   ├── appointments/
│   │   │   └── PaymentProofReviewDialog.tsx # Drawer/modal for reception verification
│   │   └── settings/
│   │       └── BookingPoliciesForm.tsx   # Add Dynamic Manual Payment Channels configuration card
│   └── portal/
│       └── AdvancePaymentModal.tsx       # Modal/card for patient to view credentials & submit proof
├── copy/
│   ├── appointments.ts                   # Correct confirmation semantics & add manual payment copy (ar & en)
│   └── settings.ts                       # Add manual payment settings copy (ar & en)
├── modules/
│   ├── admin/
│   │   └── clinic-settings.ts            # Extend ClinicDefaultsSchema with ManualPaymentSettingsSchema
│   └── appointments/
│       ├── domain/
│       │   └── payment-proof.types.ts    # Domain interfaces & Zod schemas
│       └── infrastructure/
│           └── payment-proof.repo.ts     # Redis repository for storing/fetching proofs
└── views/
    └── portal/
        └── PortalBookingView.tsx         # Update voucher to display pending clinic confirmation & advance payment CTA
```

---

## Implementation Phases & Strategy

### Phase 1: Settings & Centralized Copy (Infrastructure)
1. **Extend Settings Schema**: In `src/modules/admin/clinic-settings.ts`, define `ManualPaymentChannelSchema` and `ManualPaymentSettingsSchema`. Add default channels for Egypt (InstaPay, Vodafone Cash).
2. **Centralize Copy**: In `src/copy/appointments.ts`, update `publicBooking` copy to clearly state that the booking is `Pending Clinic Confirmation` (`بانتظار تأكيد العيادة`) and add copy for advance payment proof submission. Add corresponding English keys.
3. **Admin Settings Form**: In `src/components/admin/settings/BookingPoliciesForm.tsx`, add an interactive card to manage manual payment channels (enable/disable, edit account handle, wallet numbers, and instructions).

### Phase 2: Patient Payment Submission on `/book`
1. **Payment Proof Repository**: Create `src/modules/appointments/infrastructure/payment-proof.repo.ts` to manage Redis storage (`appointment:payment-proof:{id}`) and set index (`appointments:pending-payment-proofs`).
2. **Server Action**: In `src/actions/public-booking.ts`, implement `submitAppointmentPaymentProofAction`. Validate inputs with Zod, check 30s idempotency lock, and store the proof record.
3. **Voucher UI Integration**: In `src/views/portal/PortalBookingView.tsx`, update the success view:
   - Status badge becomes `بانتظار تأكيد العيادة ⏳`.
   - Explanatory note clarifies that reception will review the booking.
   - Prominent CTA: "سداد الرسوم وتأكيد الحجز فوراً (إثبات الجدية)".
   - Clicking opens the `AdvancePaymentModal` with 1-click copy for InstaPay handle / wallet number and reference submission form.
   - Upon submission, voucher reflects `قيد تدقيق التحويل المالي` and offers a direct WhatsApp dispatch to send the receipt screenshot to the clinic.

### Phase 3: Clinic Reception Review & Confirmation
1. **Server Actions**: In `src/actions/admin.ts`, implement:
   - `verifyAppointmentPaymentProofAction`: Approves proof, triggers ERPNext Sales Invoice and Payment Entry, sets appointment to `Confirmed` and `Paid`, clears pending proof index, and logs audit trail.
   - `rejectAppointmentPaymentProofAction`: Rejects proof with structured reason and logs audit trail.
2. **Reception Desk UI**: In `/admin/appointments` (and AppointmentsDeskManager / table):
   - Highlight appointments with pending proof using the `إثبات تحويل 💳` badge.
   - Open `PaymentProofReviewDialog` showing transfer details.
   - Enable one-click "اعتماد الدفع وتأكيد الحجز ✓" and "رفض التحويل ✗".

### Phase 4: Patient-Centric Contact Decoupling & Profile Sync with Confirmation
1. **Schema Refactoring**: Update `AppointmentPaymentProofSchema` in `src/modules/appointments/domain/payment-proof.types.ts` so `patientPhone: z.string().default('')` is no longer a strict appointment property.
2. **Server-Side Patient Resolution & Auto-Backfill**: In `submitAppointmentPaymentProofAction`:
   - Fetch contact information from linked `Patient` doc (`getPatientProfile(appt.patient)`).
   - If `Patient.mobile` in ERPNext is empty, automatically backfill it using the provided phone.
   - If provided phone differs from `patient.mobile`, return `profileUpdatePrompt` in the result payload while completing the payment proof submission.
3. **Interactive User Confirmation**: In `PortalBookingView` / `AdvancePaymentModal`:
   - If `profileUpdatePrompt` is returned, display an explicit confirmation banner asking: *"هل ترغب في تحديث رقم هاتفك المسجل في ملفك الشخصي إلى الرقم الجديد؟"*
   - Provide "تحديث الملف الشخصي" (calls `confirmPatientProfileContactUpdateAction`) and "الإبقاء على الرقم الحالي" (dismisses prompt).
4. **Permanent Profile Update Action**: Implement `confirmPatientProfileContactUpdateAction` in `src/actions/public-booking.ts` (or `src/actions/patients.ts`) to update `Patient.mobile` in ERPNext with audit logging.

### Phase 5: Automated Testing & Verification Gate
1. Unit tests for `ManualPaymentSettingsSchema` and `AppointmentPaymentProofSchema`.
2. Unit tests for `submitAppointmentPaymentProofAction`, `verifyAppointmentPaymentProofAction`, `rejectAppointmentPaymentProofAction`, and `confirmPatientProfileContactUpdateAction`.
3. Unit tests simulating appointments without `custom_phone` to ensure zero validation crashes and accurate patient-level phone resolution.
4. End-to-end verification via `pnpm lint && pnpm type-check && pnpm test && pnpm build`.