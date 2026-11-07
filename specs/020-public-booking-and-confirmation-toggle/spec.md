# Feature Specification: Reception Confirmation Toggle & Public Online Appointment Booking View

**Feature Branch**: `020-public-booking-and-confirmation-toggle`  
**Created**: 2026-11-05  
**Status**: Ready for Planning & Execution  

---

## 1. Executive Summary & Problem Statement

Currently in Nutrishift Clinic Portal:
1. **Confirmation vs. Arrival Clarification**:
   - **Confirmation (`custom_confirmation_status`)**: Represents pre-arrival commitment / certainty (verified days or weeks ahead via personal knowledge, phone/WhatsApp call, advance payment/deposit, or doctor approval). It can be confirmed (`Confirmed` / Soft Red `#fce8e6`) or pending (`Unconfirmed` / Soft Yellow `#fef7e0`), with the ability to unconfirm if done by mistake or cancel the booking.
   - **Arrival (`status = 'Checked In'`)**: Represents physical presence in the clinic on appointment day, moving the patient into the live waiting room queue. Arrival inherently implies confirmed attendance, but confirmation happens independently and prior to arrival.
   - **No Role in Queue View**: The Live Queue View (`/admin/queue`) is strictly for patients who are already in the clinic waiting room or doctor exam room. Showing confirmation toggles on live queue cards is redundant, illogical, and clutters the interface.
   - **Deliberate UI Element**: Confirmation is a serious administrative decision—not a casual on/off toggle switch. In booking forms, it must be an explicit **Confirmation Status Selector** (`[✓ مؤكد مسبقاً]` vs `[⏳ قيد التأكيد (مبدئي)]`). In the Appointments Directory, it must be an interactive **Checkmark Action (`تأكيد الموعد ✓`)** with revert/cancel options.

2. **No Public Customer-Facing Online Appointment Booking View**:
   - Prospective clients, social media visitors, and returning patients currently cannot book appointments online without receptionist credentials or an active portal account.
   - The clinic needs a **publicly accessible, mobile-responsive online booking page** (`/book`):
     - Unauthenticated and open to the public without login barriers.
     - 4-step streamlined booking wizard: Doctor, Service, Slot with real-time parity and 120s Redis hold, and Patient Details.
     - Automated Patient matching / creation in ERPNext (by mobile phone).
     - Public online bookings default to `custom_confirmation_status: 'Unconfirmed'` (`pending` - Soft Yellow `#fef7e0`).
     - Post-booking confirmation card with queue sequence token, WhatsApp direct support link, and calendar integration.

---

## 2. User Stories & Acceptance Criteria

### User Story 1 — Clean Separation of Queue View & Deliberate Booking Status Selector (Priority: P1)
**As a** clinic front-desk receptionist,  
**I want** confirmation controls removed from the live waiting room queue view, and replaced with a professional Confirmation Status Selector in booking creation forms,  
**So that** the live queue focuses strictly on patient admission, while booking forms provide a serious, deliberate confirmation state without casual toggle switches.

- **Acceptance Scenario 1.1 (Queue View Clean-up)**:
  - **Given** the receptionist views `/admin/queue` (`LiveQueueBoard.tsx`, `QueueRowStripCard.tsx`, `QueuePatientCard.tsx`, `QueueSplitTicketCard.tsx`).
  - **Then** no confirmation toggle buttons appear on live queue cards. All queue telemetry focuses on queue token, check-in time, wait duration, fees, and examination admission.

- **Acceptance Scenario 1.2 (Booking Creation Status Selector)**:
  - **Given** the receptionist creates a booking via `QuickAppointmentDialog` or `QuickBookingForm`.
  - **Then** instead of a toggle switch, a dedicated status selector displays:
    - `[✓ مؤكد مسبقاً (Confirmed)]` (Selected by default for desk bookings).
    - `[⏳ حجز مبدئي - قيد التأكيد (Pending)]` (For tentative bookings).
  - **When** submitting with `[✓ مؤكد مسبقاً]`, ERPNext saves `custom_confirmation_status = 'Confirmed'`.
  - **When** submitting with `[⏳ حجز مبدئي]`, ERPNext saves `custom_confirmation_status = 'Unconfirmed'`.

---

### User Story 2 — Appointments Directory Interactive Confirmation & Revert Action (Priority: P1)
**As a** receptionist reviewing upcoming bookings in the Appointments Directory (`/admin/appointments`),  
**I want** a clear green checkmark button (`تأكيد الموعد ✓`) on unconfirmed appointments, and an option to revert (`إلغاء التأكيد`) if marked by mistake,  
**So that** I can easily manage phone-confirmed appointments and correct accidental clicks.

- **Acceptance Scenario 2.1 (One-Click Confirmation)**:
  - **Given** an appointment with `custom_confirmation_status = 'Unconfirmed'` in `AppointmentsDirectory.tsx`.
  - **When** the receptionist clicks the `تأكيد الموعد ✓` button.
  - **Then** `updateAppointmentConfirmationStatusAction(appt.id, 'Confirmed')` is called, updating the record in ERPNext.
  - **And** the status badge immediately updates to `مؤكد ✓` with a success toast.

- **Acceptance Scenario 2.2 (Revert / Unconfirm Action)**:
  - **Given** an appointment marked as `Confirmed`.
  - **When** the receptionist selects `إلغاء التأكيد` from the action dropdown.
  - **Then** `updateAppointmentConfirmationStatusAction(appt.id, 'Unconfirmed')` reverts the status.
  - **And** the appointment returns to `قيد التأكيد ⏳`.

- **Acceptance Scenario 2.3 (Appointment Cancellation)**:
  - **Given** any scheduled appointment where the patient cancels.
  - **When** the receptionist clicks `إلغاء الموعد`.
  - **Then** the appointment status updates to `Cancelled`.

---

### User Story 3 — Public Online Appointment Booking Flow (`/book`) (Priority: P1)
**As an** online client or prospective patient,  
**I want to** access a public booking page at `/book` without logging in, choose my desired doctor, service, and available time slot, and enter my phone and name to book,  
**So that** I can secure my clinic appointment conveniently 24/7.

- **Acceptance Scenario 2.1 (Public Accessibility & Auth Bypass)**:
  - **Given** an unauthenticated visitor visits `/book`.
  - **When** the page loads.
  - **Then** `auth.config.ts` does NOT redirect to `/login`; the public booking view is displayed immediately.

- **Acceptance Scenario 2.2 (Live Slot Availability & 120s Lease Lock)**:
  - **Given** a visitor chooses Dr. Mahmoud Mostafa and a 30-minute consultation on a future date.
  - **When** viewing slots.
  - **Then** the slot grid displays real-time availability with exact color parity (red reserved, yellow pending, soft blue available, and two-tone partial linear gradients).
  - **When** the visitor clicks an available slot (e.g. `10:00`).
  - **Then** an atomic Redis slot hold is leased for 120 seconds to prevent concurrent double-booking.

- **Acceptance Scenario 2.3 (Patient Upsert & Pending Booking Creation)**:
  - **Given** the visitor enters Name `"سارة أحمد"`, Egyptian Phone `"01012345678"`, and Gender `"Female"`.
  - **When** clicking `"تأكيد طلب الحجز"`.
  - **Then** the system checks ERPNext for a patient with phone `01012345678`:
    - If found: links to the existing patient ID.
    - If not found: creates a new patient record in ERPNext with Egyptian carrier metadata.
  - **And** creates the `Patient Appointment` with:
    - `status = 'Open'`
    - `custom_confirmation_status = 'Unconfirmed'` (Pending)
    - `position_in_queue` = next atomic sequence number.
  - **And** presents a success screen with the queue token, date, time, and instructions in Arabic & English.

---

### User Story 3 — Anti-Spam & Concurrency Protection for Public Endpoints (Priority: P2)
**As a** system administrator,  
**I want** public booking actions to enforce strict phone number validation and atomic Redis idempotency locks,  
**So that** malicious scripts or accidental double-clicks cannot spam the clinic schedule or create phantom patients.

- **Acceptance Scenario 3.1**:
  - Validates Egyptian mobile phone format (`010`, `011`, `012`, `015` followed by 8 digits).
  - Acquires a Redis lock `public_booking:{phone}:{date}:{slot}` during submission to reject identical concurrent submissions within 30 seconds.

---

## 3. Requirements

### Functional Requirements
- **FR-001**: `BookAppointmentInputSchema` in `book-appointment.action.ts` MUST accept `custom_confirmation_status: z.enum(['Confirmed', 'Unconfirmed', 'Declined']).optional()`.
- **FR-002**: `bookAppointment` MUST persist `custom_confirmation_status` to ERPNext when creating `Patient Appointment`.
- **FR-003**: `receptionBookAppointmentAction` in `admin.ts` MUST accept `isConfirmed?: boolean` (defaulting to `true`) and pass `custom_confirmation_status: isConfirmed ? 'Confirmed' : 'Unconfirmed'` to `bookAppointment`.
- **FR-004**: `QuickAppointmentDialog.tsx` and `QuickBookingForm.tsx` MUST include a visual toggle switch for appointment confirmation, enabled by default with descriptive labels and helper notes.
- **FR-005**: Public route `/book` MUST be created in `src/app/book/page.tsx`, accessible without authentication in `src/auth.config.ts`.
- **FR-006**: A public server action `publicBookAppointmentAction` MUST be exposed in `src/actions/public-booking.ts` (or `appointments.ts`) without `requireAuth()`, validating inputs with Zod and matching/creating the patient in ERPNext before creating an `Unconfirmed` appointment.
- **FR-007**: The public booking page MUST use `ReceptionSlotGrid` or `AppointmentBookingModal` logic with full slot parity (working hours banner, capacity counter, two-tone linear gradients, and Radix popovers).

### Non-Functional Requirements
- **NFR-001 (Security)**: Public endpoint protected by strict Zod schema validation and Redis idempotency locks.
- **NFR-002 (Localization)**: All UI copy, labels, tooltips, and success messages localized via `src/copy/appointments.ts` for Arabic (`ar`) and English (`en`).
- **NFR-003 (Responsive UI)**: 100% responsive on mobile devices (iOS Safari, Android Chrome) with RTL layout.
- **NFR-004 (Quality Gate)**: `pnpm lint && pnpm type-check && pnpm test && pnpm build` must pass cleanly.
