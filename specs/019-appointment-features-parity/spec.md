# Feature Specification: Appointment Slot Collision Explanation, Confirmed vs Unconfirmed States, Hover Conflict Tooltips, Color Coding, and Calendar Parity

**Feature Branch**: `019-appointment-features-parity`
**Created**: 2026-11-05
**Status**: Ready for Implementation (Plan Phase Updated)
**Source Reference**: `c:\wamp64\www\mdiprove-local` (read-only reference)

---

## 1. Executive Summary & Problem Statement

In `Nutrishift-Portal`, appointment booking and directory management currently exhibit critical visual and behavioral deficiencies compared to the legacy HMS system in `mdiprove-local`:
1. **No Differentiation Between Confirmed and Unconfirmed Appointments**:
   - The system treats all bookings identically as booked/disabled. In `mdiprove-local`, appointments differentiate between **Confirmed** (Red `#fce8e6` / `#c5221f` with `✓`) and **Pending / Unconfirmed** (Soft Yellow `#fef7e0` / `#ea8600` with `⏳`).
   - If a slot is 100% occupied by unconfirmed appointments, it should show as **`pending` (Yellow)** rather than fully reserved, with clear notice that the slot has pending bookings not yet confirmed.
2. **Improper Color Coding (All Unavailable Slots Render Grey/Disabled)**:
   - In `AppointmentBookingModal.tsx`, unavailable slots are rendered as uniform grey crossed-out buttons (`bg-slate-900/20 text-slate-600 line-through`).
   - In `mdiprove-local`, slots follow strict visual color coding:
     - **Available**: Soft Blue / Emerald (`#e8f0fe`, `#1967d2`, border `#c2dbff`).
     - **Reserved (Confirmed)**: Soft Red (`#fce8e6`, `#c5221f`, border `#f6c2be`).
     - **Pending (Unconfirmed)**: Soft Yellow (`#fef7e0`, `#ea8600`, border `#fdd663`).
     - **Partially Reserved / Cannot Fit**: Two-tone split gradient showing the exact proportion of time occupied and the remaining gap, with minute badge (`${reservedMinutes}m`).
     - Even when disabled (cannot accommodate requested duration), the slot **must remain interactive on hover** to display the conflict popover explaining why it cannot fit, rather than appearing as a dead grey button.
3. **No Partial Color Filling in Patient Booking Modal**:
   - The partial color filling with two-tone linear gradient (`linear-gradient(to right, ${reservedColor} ${percentage}%, #e8f0fe ${percentage}%)`) and the interactive popover was missing from `AppointmentBookingModal.tsx`. Both reception and portal booking must share this rich visual intelligence.
4. **Localization of Explanatory Copy**:
   - Explanatory copy must be strictly localized via `src/copy/appointments.ts` (Arabic and English) without hardcoded strings, ensuring clear messages for collisions (e.g. *"لا يتسع لحجز 30 دقيقة: 15 دقيقة مشغولة بالفعل بين 9:15 ص و 9:45 ص"*).
5. **Other Missing Features from Legacy HMS (`mdiprove-local`)**:
   - **Doctor Working Schedule Header**: Displaying daily shift hours (e.g. `الدوام: الأحد 09:00 ص - 01:00 م`) above the slot grid.
   - **Available Capacity Counter**: Displaying total vs available slots count pill (e.g. `المتاح: 14 من 28 موعد`) to guide receptionists and patients.
   - **Full Calendar View**: Month/Week interactive calendar with doctor filter and appointment detail inspection.
   - **Directory Columns**: `slot_after_delay` (adjusted for doctor delay), `updated_slot`, visit subtype badges, patient phone/avatar, and instant "بدء فوري" CTA.

---

## 2. User Stories & Acceptance Criteria

### User Story 1 — Confirmed vs Unconfirmed Differentiation & Conflict Hover Popovers (Priority: P1)
**As a** receptionist or patient booking an appointment,  
**I want to** hover over any slot (available, booked, held, pending, or partially occupied) to see exact collision intervals, patient details, and whether overlapping appointments are confirmed or unconfirmed,  
**So that** I understand the schedule status with complete transparency.

- **Acceptance Scenario 1.1 (Confirmed Booking Collision)**:
  - **Given** an existing confirmed appointment exists from 09:15 to 09:45 (30 mins).
  - **When** the user views slots for a 30-minute consultation on a 15-minute raster.
  - **Then** the 09:00 slot renders as `partially_reserved` with a red split gradient fill (`50%`) and badge `15m`.
  - **And** hovering over 09:00 displays a Radix popover stating:
    - Conflicting Range: `09:15 ص - 09:45 ص`
    - Patient: `[Name] ([PAT ID])`
    - Service: `[Service Name]`
    - Status: `مؤكد ✓` (Green/Red badge)
    - Reason: `لا يتسع لحجز 30 دقيقة: 15 دقيقة مشغولة بالفعل بين 9:15 ص و 9:45 ص`

- **Acceptance Scenario 1.2 (Pending / Unconfirmed Booking Collision)**:
  - **Given** an existing unconfirmed appointment exists from 10:00 to 10:30.
  - **When** viewing the 10:00 slot.
  - **Then** the slot displays in Soft Yellow (`#fef7e0`) with status `pending`.
  - **And** hovering over it displays:
    - Status: `قيد التأكيد ⏳` (Yellow badge)
    - Notice: `هذا الوقت يحتوي على حجز قيد التأكيد ولم يكتمل بعد`

---

### User Story 2 — Rich Slot Color Coding, Partial Filling & Duration Accommodation (Priority: P1)
**As a** user selecting appointment slots,  
**I want** slots in both Reception Desk and Patient Booking Modal to follow consistent, distinct color codes instead of generic grey disabled buttons,  
**So that** I can visually identify available, pending, reserved, and partially occupied slots at a glance.

- **Acceptance Scenario 2.1 (Color Taxonomy)**:
  - `available`: Soft Blue/Green (`#e8f0fe` / `#ecfdf5`, border `#c2dbff` / `#a7f3d0`, text `#1967d2` / `#065f46`).
  - `reserved` (100% occupied by confirmed): Soft Red (`#fce8e6`, text `#c5221f`, border `#f6c2be`).
  - `pending` (100% occupied by unconfirmed): Soft Yellow (`#fef7e0`, text `#ea8600`, border `#fdd663`).
  - `held`: Amber (`#fef3c7`, text `#b45309`, border `#fcd34d`) with temporary lock countdown.
  - `partially_reserved` (with remaining gap $\ge$ service duration): Split gradient with clickable hover effect and badge `${reservedMinutes}m`.
  - `partially_reserved` (with remaining gap $<$ service duration): Split gradient with disabled cursor, but NOT generic grey; retains popover on hover.

- **Acceptance Scenario 2.2 (Slot Header Banner & Capacity)**:
  - Above the slot grid, display doctor working hours: e.g. `الدوام: الأحد 09:00 ص - 01:00 م (30 دقيقة/كشف)`.
  - Display available capacity pill: `المتاح: 12 / 24 موعد`.

---

### User Story 3 — Doctor Day Status & Calendar Overview (Priority: P2)
**As a** receptionist or clinic manager,  
**I want** date pickers and an interactive Calendar View (Month/Week) to show doctor daily capacity and occupancy at a glance,  
**So that** I can direct patients to days with available capacity without checking each day manually.

- **Acceptance Scenario 3.1**:
  - In date pickers and the Calendar View, day cells display:
    - Yellow/Amber badge or dot for `partially_reserved` days.
    - Red badge or dot for `fully_reserved` days.
  - Hovering over any date displays:
    - Total appointments.
    - Remaining available time (e.g. `المتاح: 3س 30د`).
    - Breakdown: Scheduled, Checked In, In Examination, Closed, No-Show.

---

### User Story 4 — Reception Directory Operational Parity (Priority: P2)
**As a** front-desk receptionist,  
**I want** `slot_after_delay`, `updated_slot`, visit subtype colored badges, patient phone/avatar, and a direct "Start Visit" button in the appointments table,  
**So that** I can operate the desk with maximum speed and clarity.

- **Acceptance Scenario 4.1**:
  - The appointments table displays `slot_after_delay` (time adjusted for doctor delay).
  - Displays `updated_slot` for rescheduled appointments.
  - Displays patient avatar thumbnail and phone number with quick access.
  - Displays visit subtype badges (`كشف جديد`, `إعادة أولى`, etc.).
  - Direct 1-click "بدء فوري" button admits the patient into the examination workflow.

---

## 3. Requirements

### Functional Requirements
- **FR-001**: `getBookedIntervals` in `appointment.repo.ts` MUST retrieve `custom_confirmation_status` and derive `isConfirmed: boolean` (`status in ['Checked In', 'In Examination', 'Closed'] || custom_confirmation_status === 'Confirmed'`).
- **FR-002**: `slot-generator.ts` MUST classify slot status into `'available'`, `'partially_reserved'`, `'reserved'`, `'pending'`, or `'held'`:
  - If 100% occupied by unconfirmed appointments $\rightarrow$ `'pending'`.
  - If 100% occupied and includes confirmed appointments $\rightarrow$ `'reserved'`.
  - If partially occupied $\rightarrow$ `'partially_reserved'` with `reservedColor` set to `#fce8e6` (if confirmed conflict exists) or `#fef7e0` (if only pending conflict exists).
- **FR-003**: `AppointmentBookingModal.tsx` MUST use `SlotConflictPopover` and the same color coding, two-tone linear gradient, and minute badges as `ReceptionSlotGrid.tsx` instead of plain grey disabled buttons.
- **FR-004**: System MUST display doctor working hours banner and slot capacity counter (`X / Y available`) above both slot grids.
- **FR-005**: All explanatory strings MUST use `src/copy/appointments.ts` dictionaries for Arabic and English.
- **FR-006**: Day status capacity calculation MUST compute `DayStatusSummary` with status breakdown and free minutes.
- **FR-007**: Front-desk directory table MUST display `slot_after_delay`, `updated_slot`, patient avatar, patient phone, visit subtype badges, and 1-click "بدء فوري".

### Non-Functional Requirements
- **NFR-001 (Performance)**: In-memory conflict calculation `<5ms` per day.
- **NFR-002 (Fail Loud)**: Explicit error alerts when doctor schedules are missing or ERPNext requests fail.
- **NFR-003 (Clean Code)**: Next.js 16, React 19, TypeScript strict mode, zero `any`, zero ESLint errors or warnings.
