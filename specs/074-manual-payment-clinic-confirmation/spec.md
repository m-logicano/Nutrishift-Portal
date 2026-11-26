# Feature Specification: 074-manual-payment-clinic-confirmation

**Feature Branch**: `074-manual-payment-clinic-confirmation`  
**Created**: 2026-11-15  
**Status**: In Planning  
**Input**: User request: "in http://localhost:3001/book حالة الحجز الحالية: قيد التأكيد (Pending) - لا يتطلب الدفع الآن. سيقوم فريق الاستقبال بالتواصل معك هاتفياً عبر الرقم المسجل لتأكيد الحضور وترتيب تفاصيل الزيارة. which means you get confirmation wrong. Confirmation is from side of clinic not user (user already registered he should be sure of his decision and waiting our confirmation. He can confirm by payment proves his certainty. Currently booking physical clinic in egypt: I want to plan manual payments through my defined methods of settings. 2- plan how workflow would go and how review and confirmation. /speckit-plan"

---

## 1. Executive Summary & Problem Statement

### 1.1 Conceptual Rectification: Who Confirms What?
In the current public booking flow on `http://localhost:3001/book`:
- After booking a slot, the patient is presented with an inaccurate voucher status:
  *"حالة الحجز الحالية: قيد التأكيد (Pending) - لا يتطلب الدفع الآن. سيقوم فريق الاستقبال بالتواصل معك هاتفياً عبر الرقم المسجل لتأكيد الحضور وترتيب تفاصيل الزيارة."*
  accompanied by a button labeled *"تأكيد الحجز عبر واتساب"* with a pre-filled message *"أرجو تأكيد الحضور، شكراً لكم"*.
- **The Core Flaw**: This messaging inverts the locus of confirmation. The patient has already taken deliberate action by submitting their details and reserving a clinic slot—they are waiting for the **clinic** to review and confirm their visit. The patient should not be asking themselves or the clinic to confirm their own intention.
- **The Proof of Certainty**: For physical clinic consultations in Egypt, the patient's certainty and serious commitment (*إثبات الجدية وتأكيد الحضور*) can be demonstrated immediately by paying in advance.
- **Dynamic Manual Payments**: Egyptian patients frequently transact through local instant payment mechanisms: **InstaPay**, **Vodafone Cash / Mobile Wallets**, and **Bank Transfers (e.g. CIB)**. These manual payment methods must be fully dynamic and defined through clinic settings rather than hardcoded in source files.
- **Clinic Review & Confirmation Lifecycle**: The clinic reception team must have an operational, audited workflow to review submitted payment proofs, reconcile them with bank/wallet notifications, and confirm appointments with a single click—automatically transitioning financial and confirmation states in ERPNext.

---

## 2. User Scenarios & Testing *(mandatory)*

### User Story 1 - Accurate Clinic Confirmation Messaging on Booking Voucher (Priority: P1)
When a patient completes a physical clinic booking on `http://localhost:3001/book`, the confirmation voucher clearly states that the booking request is received and is currently **Pending Clinic Confirmation (`بانتظار تأكيد العيادة`)**. The patient understands that their slot is held and that they can optionally fast-track their confirmation and prove their attendance certainty by paying the consultation fee in advance.

**Why this priority**: Corrects the inverted confirmation semantics, eliminates patient confusion, and introduces the advance payment value proposition.

**Independent Test**:
Book a slot on `/book`. The confirmation voucher displays:
1. Status badge: `بانتظار تأكيد العيادة (Pending Clinic Confirmation)`.
2. Explanation: The appointment request is logged and the clinic reception will review and confirm the booking.
3. Call-to-action: A prominent option to *"تأكيد الحجز الفوري بالدفع المسبق (إثبات الجدية)"* alongside the standard option to wait for reception contact.

**Acceptance Scenarios**:
1. **Given** a user completes Step 4 on `/book`, **When** the success voucher renders, **Then** the status states `بانتظار تأكيد العيادة` instead of implying the user must confirm their own booking.
2. **Given** the patient chooses not to pay in advance, **When** reviewing the voucher, **Then** it clearly explains that reception will review the booking and reach out via WhatsApp/Phone for final confirmation.

---

### User Story 2 - Dynamic Manual Payment Settings in Clinic Admin (Priority: P1)
The clinic administrator navigates to `/admin/settings/booking-policies` (or dedicated payment methods settings) and configures the active manual payment channels available for Egypt physical bookings (e.g., InstaPay handle/QR, Vodafone Cash mobile numbers, Bank Transfer IBAN/Account details). Each method includes toggle status, channel identifier, account holder name, and localized transfer instructions.

**Why this priority**: Eliminates hardcoded payment identifiers (adhering to Constitution Principle II), allowing clinic management to update wallets, phone numbers, and InstaPay accounts anytime without code deployments.

**Independent Test**:
Add or update an InstaPay handle and Vodafone Cash wallet in admin settings. Navigate to `/book` and verify that the payment options modal/section on the voucher renders the updated settings dynamically.

**Acceptance Scenarios**:
1. **Given** an admin in clinic settings, **When** they add or edit a manual payment method (e.g. InstaPay handle `nutrishift@instapay`), **Then** the configuration is validated via Zod and saved to `clinic-settings` (ERPNext Note + Redis cache).
2. **Given** a payment method is toggled to inactive (`active: false`), **When** a patient views the payment options, **Then** that inactive method is excluded from the choices.

---

### User Story 3 - Patient Payment Submission & Proof of Certainty (Priority: P2)
On the booking voucher, a patient who wants to guarantee their slot clicks *"تأكيد الحجز الفوري بالدفع المسبق"*. They select their preferred payment channel (e.g. InstaPay), view the transfer credentials with one-click copy buttons, execute the payment from their bank/wallet app, and submit their transaction reference number (e.g., InstaPay Ref or Vodafone Cash Sender Number) with optional proof attachment.

**Why this priority**: Enables patients to convert tentative bookings into prioritized, confirmed appointments through verifiable payment proof.

**Independent Test**:
On the voucher, click *"سداد الرسوم وتأكيد الحجز"*, select InstaPay, enter transaction reference `IP-987654321`, and submit. The voucher updates to `قيد تدقيق التحويل (Payment Under Review)` and provides an instant WhatsApp dispatch to send the receipt screenshot to the clinic reception.

**Acceptance Scenarios**:
1. **Given** a patient with an unconfirmed booking, **When** they submit a valid transaction reference, **Then** an atomic manual payment record is saved in Redis and linked to the appointment ID.
2. **Given** the payment submission succeeds, **When** the patient views the voucher, **Then** the status updates to `قيد تدقيق التحويل (Payment Submitted — Under Review)` and disables duplicate proof submissions.

---

### User Story 4 - Reception Verification & One-Click Confirmation Workflow (Priority: P2)
In the clinic reception desk (`/admin/appointments` and `/admin/queue`), appointments with submitted payment proofs are highlighted with a distinct indicator badge (`إثبات دفع مرفق 💳`). Receptionists can open the payment proof drawer, verify the reference code against clinic bank/wallet statements, and click **"اعتماد الدفع وتأكيد الحجز (Verify Payment & Confirm)"**.

**Why this priority**: Closes the loop from patient submission to ERPNext financial invoice and appointment confirmation.

**Independent Test**:
As a receptionist, view an appointment with pending payment proof. Click *"اعتماد الدفع وتأكيد الحجز"*. Verify that:
- ERPNext appointment `custom_confirmation_status` flips to `Confirmed`.
- `custom_payment_status` flips to `Paid`.
- A linked ERPNext Sales Invoice and Payment Entry are generated.
- A confirmation WhatsApp notification is queued for the patient.

**Acceptance Scenarios**:
1. **Given** an unconfirmed appointment with pending payment proof, **When** reception verifies and approves the proof, **Then** the appointment status becomes `Confirmed` and `Paid`, updating reception desk and doctor cockpit in real-time.
2. **Given** an invalid or counterfeit reference code, **When** reception clicks "رفض إثبات الدفع (Reject Proof)" with a reason, **Then** the payment status returns to `Unpaid`, the patient is alerted via WhatsApp/SMS, and the appointment reverts to standard `Pending Clinic Confirmation`.

---

### User Story 5 - Patient-Centric Contact Resolution & Profile Sync with Confirmation (Priority: P1)
The system treats the `Patient` master record as the sole authoritative source of truth for patient contact details (phone, email, full name). `Patient Appointment` and `AppointmentPaymentProof` do not treat phone as an appointment-level attribute. When a patient books or submits payment proof:
1. If the linked `Patient` profile is missing a phone number, the newly provided phone automatically backfills the patient profile in ERPNext.
2. If the patient enters a different phone number than what is currently in their profile, the provided phone is used for the current transaction/communication, and the patient is prompted with an explicit confirmation: *"Would you like to update your profile phone number to this new number?"*
3. Upon confirmation, the patient's permanent profile is updated in ERPNext. If declined, the profile remains unchanged.

**Why this priority**: Eliminates the `patientPhone` anti-pattern, prevents schema validation crashes, guarantees clean aggregate boundaries, and respects patient data consent.

**Independent Test**:
1. Submit payment proof for a patient whose appointment has no phone: verify proof saves successfully by resolving phone from the linked `Patient` doc.
2. Submit payment proof or book with a new phone number: verify the booking succeeds with the new phone, and a non-blocking confirmation prompt appears asking if the user wishes to update their permanent profile.

**Acceptance Scenarios**:
1. **Given** an appointment linked to a `Patient`, **When** payment proof is submitted, **Then** phone is resolved from `Patient.mobile` and not expected from `Patient Appointment`.
2. **Given** a patient with no mobile registered in ERPNext, **When** they submit a phone during booking/payment, **Then** the patient's ERPNext record is automatically backfilled with this phone.
3. **Given** a patient with an existing registered mobile, **When** they provide a different phone number, **Then** the system uses the new number for this booking/receipt, detects the divergence, and presents a prompt asking whether to update the permanent profile.

---

## 3. Edge Cases & Safeguards

- **EC-001: Duplicate Proof Submission**: Prevent a patient from submitting multiple rapid proofs for the same appointment by enforcing a 30-second Redis idempotency lock.
- **EC-002: Zero-Fee Services**: If the booked service fee is 0 EGP (e.g. free visit / package revisit), the advance payment section must not appear, and the voucher indicates that no payment is required.
- **EC-003: Patient Does Not Pay**: The booking remains valid in `Pending Clinic Confirmation`. The clinic reception can confirm it verbally after phone contact or cancel it according to cancellation cutoff policies.
- **EC-004: Partial or Mismatched Payment**: If the patient pays less than the consultation fee, reception can record the exact amount received (`Partially Paid`), which keeps the appointment `Confirmed` with remaining balance due at reception.
- **EC-005: Stale Slot Holds**: If clinic policy enforces payment within `slotHoldTimeoutMinutes` (e.g. 15 minutes) for high-demand slots, the slot lease behaves according to configured booking policies.

---

## 4. Functional Requirements

- **FR-001**: System MUST update public booking copy in `src/copy/appointments.ts` to reflect that confirmation is issued by the clinic, not the patient.
- **FR-002**: System MUST add a `manualPaymentMethods` schema to `BookingPoliciesSchema` in `src/modules/admin/clinic-settings.ts`.
- **FR-003**: System MUST provide an administrative UI in `BookingPoliciesForm.tsx` to configure manual payment channels (InstaPay, Vodafone Cash, Bank Transfer) with name, account identifier, account holder, and transfer instructions.
- **FR-004**: System MUST render an interactive Advance Payment proof submission workflow on the booking voucher at `/book`.
- **FR-005**: System MUST validate payment proof submissions with Zod (`appointmentId`, `paymentMethodId`, `transactionRef`, `senderPhone`, `amount`).
- **FR-006**: System MUST persist payment proofs in Redis with 30-day TTL under `appointment-payment-proof:{appointmentId}`.
- **FR-007**: System MUST display a payment proof inspection badge and drawer in the reception Appointments Directory (`/admin/appointments`).
- **FR-008**: System MUST provide a receptionist server action `verifyAppointmentPaymentProofAction` that marks the appointment `Paid` and `Confirmed`, creates ERPNext invoice/payment entries, and logs an immutable audit trail.
- **FR-009**: System MUST provide a receptionist server action `rejectAppointmentPaymentProofAction` to handle fraudulent or incorrect transfers with structured feedback.
- **FR-010**: System MUST strictly adhere to Constitution Principle II: all messages, labels, placeholders, and error toasts must reside in `src/copy/`.
- **FR-011**: System MUST decouple contact details from appointment and payment proof entities, resolving contact attributes directly from the linked `Patient` profile (`patient.mobile`).
- **FR-012**: System MUST automatically backfill missing `Patient` contact attributes from newly provided booking/payment data, and if newly provided data differs from existing profile data, prompt the user for confirmation to update their permanent profile.