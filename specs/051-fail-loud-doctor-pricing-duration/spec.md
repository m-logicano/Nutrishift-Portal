# Feature Specification: Fail-Loud Doctor Pricing, Duration Parity & Fallback Elimination

**Feature Branch**: `051-fail-loud-doctor-pricing-duration`  
**Created**: 2026-11-11  
**Status**: Draft  
**Input**: User description: "u stupoidly still go anutpatter and use fuckign fallbacvk remove all of them fual louid waith warning /speckit-specify these uissiue"

---

## 1. Overview & Business Intent

In Nutrishift Clinic Portal, doctors have tailored clinical terms: consultation pricing (e.g. 200 EGP) and appointment durations (e.g. 15 minutes instead of the default 30 minutes). 

Previously, several silent fallbacks, query degradation paths, and hardcoded values masked critical bugs across the clinical and financial lifecycles:
1. **Silent Fallback Degradation**: When querying appointments, requesting unprovisioned upstream fields triggered an upstream HTTP 417 error that silently caught the exception and executed a fallback query dropping all financial attributes (`custom_fee_gross`, `custom_net_amount`, `custom_payment_status`).
2. **Hardcoded Fallbacks Masking Missing Data**: In the appointment directory, reception dialogs, and financial modals, missing financial attributes silently fell back to a hardcoded `500 EGP`, masking underlying data retrieval bugs and violating Constitution Principle I (Fail Loud) and Principle II (No Hardcoded Values).
3. **Double-Counting Collection Balances**: Appointments were marked with full paid amount at creation time before payment occurred, causing immediate payment collection to double-count payments (e.g., 200 EGP + 200 EGP = 400 EGP) and flag paid appointments as "Partially Paid" against the 500 EGP fallback.
4. **Duration Discrepancies**: Doctor consultation durations (e.g., 15 minutes) were overridden by external vendor default appointment type durations (30 minutes) on persistence, and Arabic practitioner name resolution failed silently due to regex stripping.

This feature eliminates all silent fallbacks, enforces loud failure with actionable diagnostic alerts whenever data or integration anomalies occur, guarantees exact doctor-level fee and duration parity across all booking and collection surfaces, and eliminates payment double-counting.

---

## 2. User Scenarios & Testing *(mandatory)*

### User Story 1 - Doctor Consultation Fee & Payment Collection Accuracy (Priority: P1)

As a clinic receptionist collecting fees for an appointment with Dr. Mahmoud Mostafa, I need the collection dialog to reflect the doctor's exact consultation rate (200 EGP) and true paid balance so that the appointment status displays accurately as "Paid" (`مدفوع`) with zero remaining balance, without ever defaulting to a hardcoded fee or showing false partial payment.

**Why this priority**: Directly affects patient billing, cash drawer reconciliation, financial ledgers, and receptionist trust. False partial payments and inflated fees cause immediate billing disputes with patients.

**Independent Test**: Book an appointment for Dr. Mahmoud Mostafa for `new_visit` (200 EGP), record full payment of 200 EGP, and verify in the appointment directory and collection modal that total fee is 200 EGP, paid is 200 EGP, remaining is 0 EGP, and status badge is `مدفوع ✓`.

**Acceptance Scenarios**:
1. **Given** Dr. Mahmoud Mostafa's consultation rate is configured as 200 EGP, **When** reception opens the collection modal for his appointment, **Then** the total service fee displays as 200 EGP (not 500 EGP).
2. **Given** an appointment with a 200 EGP fee is paid in full (200 EGP cash), **When** reviewing the appointment record, **Then** the recorded paid amount is exactly 200 EGP (not 400 EGP), remaining amount is 0 EGP, and the payment status is "Paid".
3. **Given** an appointment where financial fields cannot be retrieved or are null, **When** the system attempts to compute or display fees, **Then** the system MUST NOT silently default to 500 EGP; it MUST fail loud with an explicit diagnostic alert identifying the missing financial snapshot.

---

### User Story 2 - Accurate Appointment Duration & Schedule Integrity (Priority: P1)

As a clinic receptionist or patient booking a consultation with Dr. Mahmoud Mostafa, I need the appointment duration to be scheduled and recorded as the doctor's configured 15 minutes so that clinic rooms, daily queues, and schedule intervals accurately reflect the doctor's operating time rather than an arbitrary 30-minute default.

**Why this priority**: Preserves clinic capacity and queue throughput. Inflated appointment durations (30 min vs 15 min) cut clinic capacity in half, distort queue wait time estimates, and misalign patient arrival times.

**Independent Test**: Book an appointment with Dr. Mahmoud Mostafa for a 15-minute consultation; inspect the saved appointment record and schedule grid to verify the slot duration is exactly 15 minutes.

**Acceptance Scenarios**:
1. **Given** a doctor with a 15-minute consultation customization, **When** an appointment is scheduled and saved, **Then** the appointment duration is recorded as 15 minutes and the scheduled end time is exactly 15 minutes after the start time.
2. **Given** a booking request initiated using the practitioner's Arabic display name (e.g. `د. محمود مصطفى`) or ID, **When** resolving doctor preferences and duration overrides, **Then** the system successfully resolves the 15-minute duration customization without discarding Arabic characters.
3. **Given** an external system schema or controller attempts to alter the duration to an uncustomized default, **When** rendering clinic calendars and queue telemetry, **Then** the portal calculates and displays the effective customized duration and surfaces a warning if external sync diverged.

---

### User Story 3 - Elimination of Silent Fallbacks & Fail-Loud Error Visibility (Priority: P1)

As a clinic administrator or front-desk operator, I need any unexpected integration failure, schema divergence, or missing data to surface immediately and visibly with descriptive diagnostics rather than silently masking the error behind empty arrays, dropped columns, or fallback values.

**Why this priority**: Enforces Constitution Principle I (Fail Loud). Silent catch blocks and fallbacks allow defects to accumulate unnoticed in production until financial records corrupt.

**Independent Test**: Simulate an integration query failure or field mismatch; verify that the system does not silently strip data fields or fall back to default values, but instead displays a visible operational warning toast/banner while logging full structured error context.

**Acceptance Scenarios**:
1. **Given** an upstream database or API query error during appointment retrieval, **When** the desk loads, **Then** the system MUST NOT silently drop financial columns (`custom_fee_gross`, `custom_net_amount`); it MUST raise a visible notification detailing the query failure.
2. **Given** any component rendering appointment fees or durations, **When** the value is missing or corrupted, **Then** the component MUST display an explicit "Data Missing / Requires Review" indicator instead of a magic number (such as `500`).
3. **Given** any catch block in the appointment desk or billing action, **When** an exception occurs, **Then** complete contextual metadata (operation name, entity ID, error code, timestamp) must be logged and surfaced.

---

### Edge Cases

- **Newly Added Practitioner Without Customizations**: If a doctor has no custom fee or duration configured, the system must resolve the official clinic catalog standard fee and duration (with an explicit indicator that base catalog terms apply), never an arbitrary hardcoded number.
- **Multi-Service Visit with Zero-Duration Add-on**: When a 15-minute consultation is booked alongside a 0-minute auxiliary service (e.g., diet plan delivery), total duration must remain exactly 15 minutes without resetting to 30 minutes.
- **Partial Payment on Overridden Fee**: When a patient pays 100 EGP toward a 200 EGP customized fee, the status must correctly show `Partially Paid` with exactly 100 EGP remaining, calculated against 200 EGP (not 500 EGP).
- **Offline / Stale Cache Recovery**: If Redis cache is empty or reconnecting, doctor customizations must reload reliably from authoritative settings without falling back to blank configurations.

---

## 3. Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST calculate all appointment service gross fees, net amounts, and discounts strictly from the effective catalog snapshot or doctor override, prohibiting any inline hardcoded numerical fallback.
- **FR-002**: System MUST eliminate all silent catch blocks and fallback queries in the appointment desk; all upstream field queries must be verified against current schema capabilities, and any failure must surface an explicit operational error.
- **FR-003**: System MUST initialize appointment `paid_amount` to 0 upon initial appointment creation, recording payment increments only when a payment transaction is explicitly executed and confirmed.
- **FR-004**: System MUST ensure payment collection actions do not double-count previously recorded amounts; collection must add strictly the newly received payment to any verified historical payments.
- **FR-005**: System MUST preserve and enforce doctor-specific duration overrides (e.g. 15 minutes) across slot generation, appointment booking, queue estimation, and directory display.
- **FR-006**: System MUST support Unicode and Arabic script in practitioner key normalization (`normalizePractitionerKey`), ensuring Arabic practitioner names (e.g. `د. محمود مصطفى`) resolve to their customization record identically to Latin identifiers.
- **FR-007**: System MUST display an explicit diagnostic warning banner on the appointment desk whenever an appointment record contains missing financial fields, guiding staff to re-sync rather than presenting false financial numbers.
- **FR-008**: System MUST ensure that payment status evaluation (`Paid`, `Partially Paid`, `Unpaid`) compares verified paid amounts against the actual effective net amount, eliminating false partial payment flags.

---

### Key Entities

- **Doctor Customization**: Practitioner-specific configuration containing `service_overrides` (custom duration in minutes, custom rate in EGP/USD, availability flag) and `allowed_service_ids`.
- **Appointment Financial Snapshot**: Immutable record of `service_fee_gross`, `discount_amount`, `net_amount`, `paid_amount`, `payment_status`, and `payment_mode` captured for an individual appointment.
- **Effective Appointment View Item**: Unified representation of an appointment presented in the directory, calendar, and quick card, containing verified financial, clinical, and scheduling data with zero silent fallback values.

---

## 4. Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of appointments booked with custom doctor rates display the exact customized rate in directory views and payment modals with zero hardcoded `500 EGP` occurrences.
- **SC-002**: Zero occurrences of double-counted `paid_amount` on new appointments: fully paid appointments of 200 EGP reflect exactly 200 EGP paid, 0 EGP remaining, and "Paid" status.
- **SC-003**: 100% of appointments booked with custom doctor durations reflect the doctor's custom duration (e.g. 15 minutes) across calendar slots and queue timelines.
- **SC-004**: 100% of queries with unprovisioned fields or upstream errors surface visible operational alerts with zero silent fallback queries dropping financial columns.
- **SC-005**: Arabic doctor names resolve customizations with 100% parity to Latin doctor IDs.

---

## 5. Assumptions

- Existing appointments with corrupted historical `paid_amount` (e.g. 400 EGP on a 200 EGP fee) will be identified and reconciled during implementation verification.
- The authoritative source for doctor service pricing and duration overrides is `defaults.practitionerCustomizations` stored in Redis and ClinicDefaults.
- External upstream ERPNext DocTypes must not be destructively mutated; custom fields (`custom_fee_gross`, `custom_net_amount`, `custom_payment_status`, `custom_payment_mode`) are already provisioned and functional on `Patient Appointment`.
