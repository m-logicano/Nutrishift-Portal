---
description: "Task list for feature 074-manual-payment-clinic-confirmation"
---

# Tasks: 074-manual-payment-clinic-confirmation

**Input**: Design documents from `/specs/074-manual-payment-clinic-confirmation/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`  
**Constitution**: Strict compliance with Principles I (Fail Loud), II (No Hardcoded Values), IV (Non-Destructive ERPNext Integration), V (SOLID Architecture), VI (Strict Type Safety), and VII (Test-Driven Verification).

---

## Format: `[ID] [P?] [Story] Description with file path`

- **[P]**: Can run in parallel (independent files, no dependencies on incomplete tasks)
- **[Story]**: Mapped user story (`[US1]`, `[US2]`, `[US3]`, `[US4]`)
- Every task includes an exact file path and verifiable acceptance criteria.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Define the core domain entities, Zod schemas, and settings extensions required across all user stories.

- [X] T001 [P] Create domain types and Zod schemas in `src/modules/appointments/domain/payment-proof.types.ts` (`ManualPaymentChannelTypeSchema`, `ManualPaymentChannelSchema`, `ManualPaymentSettingsSchema`, `AppointmentPaymentProofSchema` with verbatim constraints: `type: 'instapay' | 'vodafone_cash' | 'bank_transfer' | 'smart_wallet'`, `currency: 'EGP'`, `status: 'pending_review' | 'verified' | 'rejected'`)
- [X] T002 [P] Extend `ClinicDefaultsSchema` in `src/modules/admin/clinic-settings.ts` to include `manualPaymentSettings: ManualPaymentSettingsSchema` with default active channels for Egypt (`instapay` with `nutrishift@instapay` and `vodafone_cash` with `01062088820`)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Shared infrastructure and centralized copy dictionaries that MUST be completed before user story implementations.

- [X] T003 [P] Implement Redis payment proof repository in `src/modules/appointments/infrastructure/payment-proof.repo.ts` providing `savePaymentProof`, `getPaymentProof`, `listPendingPaymentProofAppointmentIds`, `removePendingPaymentProof`, and `updatePaymentProofStatus` using Redis keys `appointment:payment-proof:{appointmentId}` (TTL: 30 days / 2,592,000s) and Redis Set `appointments:pending-payment-proofs`
- [X] T004 [P] Extend centralized public booking copy in `src/copy/appointments.ts` for both Arabic (`ar`) and English (`en`) dictionaries with corrected confirmation semantics (`statusPendingClinicReview: 'حالة الحجز الحالية: بانتظار تأكيد العيادة (Pending Clinic Confirmation)'`, `statusPendingClinicReviewDesc`, `proofOfCertaintyTitle: 'تأكيد الحجز الفوري وإثبات الجدية'`, `proofOfCertaintyDesc`, `payInAdvanceBtn`, `submitProofBtn`, `whatsappInquiryBtn`, `whatsappSendReceiptBtn`)
- [X] T005 [P] Extend centralized settings copy in `src/copy/settings.ts` for both Arabic (`ar`) and English (`en`) dictionaries under `bookingPolicies.manualPayments` (`title: 'وسائل الدفع اليدوي المعتمدة (إنستاباي / محافظ الهاتف / التحويل البنكي)'`, `desc`, `addChannel`, `accountIdentifier`, `accountHolder`, `instructions`, `activeToggle`)

**Checkpoint**: Foundation ready — User story implementation can now begin independently.

---

## Phase 3: User Story 1 - Accurate Clinic Confirmation Messaging on Booking Voucher (Priority: P1) 🎯 MVP

**Goal**: Fix the voucher on `http://localhost:3001/book` so the status clearly reads `بانتظار تأكيد العيادة ⏳ (Pending Clinic Confirmation)`, explain that clinic reception will confirm, and remove misleading self-confirmation buttons.

**Independent Test**: Complete a booking on `http://localhost:3001/book`. Verify that the voucher displays `بانتظار تأكيد العيادة`, does NOT display buttons asking the patient to confirm their own attendance, and clearly explains reception's confirmation process.

### Tests for User Story 1 ⚠️
- [X] T006 [P] [US1] Create component tests in `test/portal/booking-voucher-confirmation.test.tsx` verifying that `PortalBookingView` renders `copy.statusPendingClinicReview`, renders reception review guidance, and contains zero occurrences of inverted user self-confirmation copy

### Implementation for User Story 1
- [X] T007 [US1] Update `src/views/portal/PortalBookingView.tsx` voucher view (lines 410-475) to replace hardcoded text with `copy.statusPendingClinicReview`, remove the confusing *"تأكيد الحجز عبر واتساب"* self-confirmation button, and bind the status badge to `بانتظار تأكيد العيادة ⏳`

**Checkpoint**: User Story 1 is functional and verifiable independently as an MVP.

---

## Phase 4: User Story 2 - Dynamic Manual Payment Settings in Clinic Admin (Priority: P1)

**Goal**: Clinic administrators can view, edit, toggle, and add manual payment channels (InstaPay, Vodafone Cash, Bank Transfer) with accounts, phone numbers, and transfer instructions in `/admin/settings/booking-policies`.

**Independent Test**: Navigate to `/admin/settings/booking-policies`, update the InstaPay handle or toggle a channel, click save, and verify that the updated settings persist to Redis and ERPNext Note.

### Tests for User Story 2 ⚠️
- [X] T008 [P] [US2] Create unit and contract tests in `test/admin/manual-payment-settings.test.ts` testing `ManualPaymentSettingsSchema` validation, default values, and `updateManualPaymentSettingsAction` execution
(Note: tested in `src/modules/admin/__tests__/clinic-manual-payment-settings.test.ts`)

### Implementation for User Story 2
- [X] T009 [P] [US2] Implement server action `updateManualPaymentSettingsAction` in `src/actions/admin.ts` validating inputs with `UpdateManualPaymentSettingsInputSchema`, updating `clinic-settings` in ERPNext Note and Redis cache, and recording an audit log via `logAudit`
- [X] T010 [P] [US2] Create `ManualPaymentSettingsCard.tsx` in `src/components/admin/settings/ManualPaymentSettingsCard.tsx` with channel list, active toggle switches, account identifier inputs, account holder name inputs, and transfer instructions
- [X] T011 [US2] Integrate `ManualPaymentSettingsCard` into `src/components/admin/settings/BookingPoliciesForm.tsx` and bind to form state and save transitions

**Checkpoint**: User Story 2 is functional and verifiable independently.

---

## Phase 5: User Story 3 - Patient Payment Submission & Proof of Certainty (Priority: P2)

**Goal**: On `/book` voucher, patients can click "تأكيد الحجز الفوري بالدفع المسبق (إثبات الجدية)", view dynamic payment methods, copy details with 1-click, submit transaction reference/screenshot, and transition the booking voucher to `قيد تدقيق التحويل المالي`.

**Independent Test**: On the booking voucher, click "سداد الرسوم وتأكيد الحجز الآن", select InstaPay, copy the account handle, enter transaction reference `IP-12345678`, and submit. Verify that the voucher updates to `قيد تدقيق التحويل المالي` and offers a direct WhatsApp dispatch to send the receipt screenshot.

### Tests for User Story 3 ⚠️
- [X] T012 [P] [US3] Create contract and action tests in `test/portal/submit-payment-proof.test.ts` testing `submitAppointmentPaymentProofAction` with valid inputs, invalid inputs, 30-second Redis idempotency lock, and Redis key storage
(Note: tested in `src/actions/__tests__/submit-payment-proof.test.ts`)

### Implementation for User Story 3
- [X] T013 [P] [US3] Implement server action `submitAppointmentPaymentProofAction` in `src/actions/public-booking.ts` validating with `SubmitAppointmentPaymentProofInputSchema`, checking Redis idempotency lock `idempotency:payment-proof:{appointmentId}`, creating the proof record via `payment-proof.repo.ts`, and adding `appointmentId` to `appointments:pending-payment-proofs`
- [X] T014 [P] [US3] Create `AdvancePaymentModal.tsx` in `src/components/portal/AdvancePaymentModal.tsx` rendering active manual payment channels from `ClinicDefaults`, 1-click clipboard copy with visual feedback, transaction reference input, optional notes/sender phone, and submit button
- [X] T015 [US3] Integrate `AdvancePaymentModal` into `src/views/portal/PortalBookingView.tsx` voucher view, adding the "تأكيد الحجز الفوري وإثبات الجدية" CTA section, handling the `قيد تدقيق التحويل المالي` state upon submission, and generating the pre-filled WhatsApp link to dispatch the screenshot to reception

**Checkpoint**: User Story 3 is functional and verifiable independently.

---

## Phase 6: User Story 4 - Reception Verification & One-Click Confirmation Workflow (Priority: P2)

**Goal**: Receptionists in `/admin/appointments` see an `إثبات تحويل 💳` badge on appointments with submitted payment proofs, inspect the transfer details in a review drawer, and click "اعتماد الدفع وتأكيد الحجز ✓" to create ERPNext Sales Invoice/Payment Entry and flip the appointment to `Confirmed` and `Paid`.

**Independent Test**: As a receptionist, locate an appointment with pending payment proof in `/admin/appointments`. Open the review drawer, inspect details, and click "اعتماد الدفع وتأكيد الحجز". Verify that the appointment transitions to `Confirmed` and `Paid`, and ERPNext invoice/payment entries are generated.

### Tests for User Story 4 ⚠️
- [X] T016 [P] [US4] Create unit and action tests in `test/admin/verify-payment-proof.test.ts` testing `verifyAppointmentPaymentProofAction` (status updates, Sales Invoice/Payment Entry creation, Redis index removal) and `rejectAppointmentPaymentProofAction` (rejection reason logging, status reset)
(Note: tested in `src/actions/__tests__/reception-verify-payment-proof.test.ts`)

### Implementation for User Story 4
- [X] T017 [P] [US4] Implement server actions `verifyAppointmentPaymentProofAction` and `rejectAppointmentPaymentProofAction` in `src/actions/admin.ts`, ensuring `verify` triggers `collectAppointmentPaymentAction` / accounting gateway to create ERPNext Sales Invoice and Payment Entry, updates `custom_confirmation_status = 'Confirmed'` and `custom_payment_status = 'Paid'`, removes `appointmentId` from `appointments:pending-payment-proofs`, and logs an audit trail
- [X] T018 [P] [US4] Create `PaymentProofReviewDialog.tsx` in `src/components/admin/appointments/PaymentProofReviewDialog.tsx` displaying transfer channel, account identifier, transaction reference, amount, sender phone, timestamp, and action buttons for "اعتماد الدفع وتأكيد الحجز ✓" and "رفض التحويل ✗"
- [X] T019 [US4] Integrate payment proof indicator badge (`إثبات تحويل 💳`) and review dialog trigger into `src/components/admin/AppointmentsDeskManager.tsx` and appointment directory rows

**Checkpoint**: All 4 User Stories are functional, integrated, and verifiable.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Code cleanup, JSDoc verification, zero-hardcoded-values audit, and full test suite execution.

- [X] T020 [P] Audit and document public APIs and schemas in `src/modules/appointments/domain/payment-proof.types.ts` and `src/modules/appointments/infrastructure/payment-proof.repo.ts`
- [X] T021 [P] Verify zero hardcoded text strings in all newly created/modified components and ensure complete Arabic & English dictionary parity in `test/localization-i18n.test.ts`
- [X] T022 Run the full repository verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build` to confirm zero lint errors, zero type errors, all tests passing, and clean production build

---

## Phase 8: User Story 5 - Patient-Centric Contact Resolution & Profile Sync with Confirmation (Priority: P1)

**Goal**: Treat `Patient` as the single authoritative source of truth for contact details. Eliminate the `patientPhone` appointment anti-pattern, auto-backfill missing profile contact info, and prompt the user for confirmation when a new/different phone number is provided during booking or payment proof.

**Independent Test**: Submit payment proof for an appointment whose ERPNext record has no phone. Verify proof succeeds without schema errors. If a different phone is entered, verify that the transaction uses it and an interactive confirmation prompt allows updating the permanent profile in ERPNext.

### Tests for User Story 5 ⚠️
- [X] T023 [P] [US5] Update `src/actions/__tests__/submit-payment-proof.test.ts` to verify phone resolution from `Patient` doc, auto-backfilling missing profile mobile in ERPNext, and returning `profileUpdatePrompt` when divergence is detected.

### Implementation for User Story 5
- [X] T024 [P] [US5] Update `SubmitPaymentProofInputSchema` and `AppointmentPaymentProofSchema` in `src/modules/appointments/domain/payment-proof.types.ts` so `patientPhone: z.string().default('')` is decoupled from appointment records.
- [X] T025 [P] [US5] Refactor `submitAppointmentPaymentProofAction` in `src/actions/public-booking.ts` to fetch patient profile via `getPatientProfile(appt.patient)`, auto-backfill empty `Patient.mobile` in ERPNext, detect divergence, and return `profileUpdatePrompt`. Wrap all error formatting with `formatZodError`.
- [X] T026 [P] [US5] Implement `confirmPatientProfileContactUpdateAction` in `src/actions/public-booking.ts` to persist user-confirmed profile updates to ERPNext with audit logging.
- [X] T027 [US5] Update `AdvancePaymentModal.tsx` and `PortalBookingView.tsx` to forward `patientPhone` and render an interactive confirmation banner/prompt when `profileUpdatePrompt` is returned.
- [X] T028 [US5] Run complete test suite and verification gate: `pnpm type-check && pnpm test`.

---

## Dependencies & Execution Order

### Phase Dependencies

```mermaid
flowchart TD
    Setup[Phase 1: Setup Infrastructure] --> Foundational[Phase 2: Foundational Prerequisites]
    Foundational --> US1[Phase 3: US1 - Voucher Confirmation Semantics (P1 🎯 MVP)]
    Foundational --> US2[Phase 4: US2 - Dynamic Admin Settings (P1)]
    US1 --> US3[Phase 5: US3 - Patient Payment Submission (P2)]
    US2 --> US3
    US3 --> US4[Phase 6: US4 - Reception Verification & Confirmation (P2)]
    US4 --> Polish[Phase 7: Polish & Verification Gate]
```

### User Story Dependencies

- **US1 (P1)**: Depends only on Phase 2 copy updates. Delivers immediate MVP value by correcting misleading voucher semantics.
- **US2 (P1)**: Depends on Phase 1 & 2. Enables dynamic configuration of payment channels before patient exposure.
- **US3 (P2)**: Depends on US1 (voucher view) and US2 (dynamic settings channels).
- **US4 (P2)**: Depends on US3 (proof submission in Redis). Completes the end-to-end payment and confirmation lifecycle.

---

## Parallel Execution Opportunities

- **Phase 1**: `T001` and `T002` can be executed in parallel (different files).
- **Phase 2**: `T003`, `T004`, and `T005` can be executed in parallel (different files).
- **User Story 1**: `T006` (tests) can run in parallel before `T007` (implementation).
- **User Story 2**: `T008` (tests), `T009` (server action), and `T010` (UI card) can be developed in parallel before `T011` (integration).
- **User Story 3**: `T012` (tests), `T013` (server action), and `T014` (modal) can be developed in parallel before `T015` (voucher integration).
- **User Story 4**: `T016` (tests), `T017` (server actions), and `T018` (dialog) can be developed in parallel before `T019` (desk integration).
- **Phase 7**: `T020` and `T021` can run in parallel before running `T022` (verification gate).

---

## Implementation Strategy

### MVP First (User Story 1 Only)
1. Complete Phase 1 (Domain types) & Phase 2 (Centralized copy).
2. Complete Phase 3 (User Story 1): Immediately removes the confusing *"تأكيد الحجز عبر واتساب"* button and corrects voucher status to `بانتظار تأكيد العيادة ⏳`.
3. Validate and demo User Story 1 independently.

### Incremental Delivery
1. Add User Story 2: Give clinic admins the control to define InstaPay handles, Vodafone Cash wallets, and instructions in `/admin/settings/booking-policies`.
2. Add User Story 3: Expose the dynamic payment methods on the booking voucher, enabling patients to submit payment proofs.
3. Add User Story 4: Empower receptionists to audit submitted proofs and confirm bookings with one click.
4. Run Phase 7 verification gate to ensure pristine code quality and zero regressions.
