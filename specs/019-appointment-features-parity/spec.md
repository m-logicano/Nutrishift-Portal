# Feature Specification: Appointment Slot Collision Explanation, Hover Conflict Tooltips, Color Coding, and Calendar Parity

**Feature Branch**: `019-appointment-features-parity`
**Created**: 2026-11-05
**Status**: Ready for Implementation
**Source Reference**: `c:\wamp64\www\mdiprove-local` (read-only reference)

---

## 1. Executive Summary & Problem Statement

In `Nutrishift-Portal`, appointment booking and directory management currently operate with rudimentary status indicators:
1. When an appointment is booked for 30 minutes at **09:15** (interval `09:15 - 09:45`), the preceding slot at **09:00** is disabled. Because slots are rasterized on a 15-minute grid (`08:45, 09:00, 09:15...`), a 30-minute booking at 09:00 would end at 09:30, directly colliding with the 09:15 reservation for 15 minutes. However, the UI provides **zero contextual feedback**, simply rendering a generic disabled grey button with no explanation, confusing receptionists.
2. In the reference codebase (`mdiprove-local`), appointment booking and management featured rich visual intelligence:
   - **Partial reservation visualization**: Two-tone gradient showing occupied percentage + occupied minutes badge.
   - **Interactive conflict popovers on hover**: Showing exact conflicting intervals, conflicting patient name & ID, service name, status (`confirmed ✓` vs `pending ⏳`), and a clear accommodation verdict (e.g. `✗ Cannot fit 30 min appointment. 15 min already occupied`).
   - **Day status coloring & occupancy tooltips**: Calendar and date-picker day cells colored yellow/orange for partially reserved days and red for fully booked days, with hover cards breaking down available time (e.g. `3h 30m`) and appointment statuses.
   - **Full Calendar view**: Month/Week/Day interactive FullCalendar with doctor filters and appointment detail modals.
   - **Reception table enhancements**: `slot_after_delay` (time adjusted for doctor delay), `updated_slot`, visit subtype colored badges (`coloring-accord-visit`), and instant "Start Visit" buttons.

This feature bridges all gaps between `Nutrishift-Portal` and `mdiprove-local`.

---

## 2. User Stories & Acceptance Criteria

### User Story 1 — Interactive Slot Hover & Conflict Inspector (Priority: P1)
**As a** clinic receptionist or patient booking an appointment,  
**I want to** hover over any occupied, disabled, or partially occupied slot to see why it is unavailable and which appointment overlaps with it,  
**So that** I understand the schedule collision without confusion or manual guesswork.

- **Acceptance Scenario 1.1**:
  - **Given** an existing appointment is booked from 09:15 to 09:45 (30 mins).
  - **When** the user views slots for a 30-minute consultation on the 15-minute raster.
  - **Then** the 09:00 slot displays as disabled or partially reserved with a warning tint.
  - **And** hovering over 09:00 displays a floating Popover/Tooltip stating:
    - Conflicting Range: `09:15 - 09:45`
    - Patient: `[Patient Name] ([PAT Code])`
    - Service: `[Service Name]`
    - Status: `مؤكد (Confirmed ✓)`
    - Reason: `لا يتسع لحجز 30 دقيقة: 15 دقيقة مشغولة بالفعل في هذه الفترة (Cannot fit 30 min appointment: 15 min already occupied).`

- **Acceptance Scenario 1.2**:
  - **Given** an available slot with zero conflicts.
  - **When** the user hovers over the slot.
  - **Then** the tooltip displays `متاح للحجز (30 دقيقة كاملة)`.

---

### User Story 2 — Rich Slot Color Coding & Partial Reservation Rendering (Priority: P1)
**As a** receptionist,  
**I want** slots to visually indicate their occupancy level with color coding matching `mdiprove-local`,  
**So that** I can instantly differentiate between fully free, partially occupied, pending hold, and fully booked times.

- **Acceptance Scenario 2.1**:
  - `available`: Emerald / Soft Blue with clear borders.
  - `partially_reserved` (where remaining time accommodates duration): Soft green/blue with occupancy indicator badge showing occupied minutes (e.g. `15m`).
  - `partially_reserved` (where duration exceeds available gap): Warning / soft red gradient background showing the percentage occupied (`linear-gradient`) and disabled cursor.
  - `reserved` / `booked`: Soft red / neutral slate with conflict popover on hover.
  - `held`: Amber with hold countdown timer.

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

### User Story 4 — Reception Directory Operational Enhancements (Priority: P2)
**As a** receptionist operating the front desk,  
**I want to** see `slot_after_delay` (delay-adjusted time) and quick action CTAs directly in the appointments table,  
**So that** I can guide arriving patients accurately and start visits seamlessly.

- **Acceptance Scenario 4.1**:
  - The appointments table displays an "الوقت المتوقع مع التأخير" (`slot_after_delay`) column showing the doctor's adjusted time when doctor delay is recorded.
  - Direct "بدء الكشف / تم الحضور" button is accessible for quick check-in.
  - Patient row displays avatar thumbnail and phone number alongside PAT code.

---

## 3. Requirements

### Functional Requirements
- **FR-001**: Slot generation algorithm MUST calculate and return all overlapping `conflicts` (patient name, id, start time, end time, service name, status) for candidate slots.
- **FR-002**: Slot generation algorithm MUST compute `reserved_minutes`, `reserved_percentage`, `can_accommodate`, and localized `can_accommodate_reason`.
- **FR-003**: `ReceptionSlotGrid` and `AppointmentBookingModal` MUST render interactive floating tooltips/popovers with conflict breakdowns.
- **FR-004**: System MUST provide a Server Action & Repository method `getPractitionerDayStatus(practitionerId, startDate, endDate)` returning day-level capacity metrics (`free_minutes`, `reserved_minutes`, `status`, `counts`).
- **FR-005**: `AppointmentsDeskManager` MUST support switching between Table Directory View and Month/Week Calendar View with practitioner filtering.
- **FR-006**: Fix bug in `ReceptionSlotGrid.tsx` lines 204-205 where `isHeld` and `isBooked` evaluate identical conditions.

### Non-Functional Requirements
- **NFR-001 (Performance)**: Conflict calculation MUST run in memory during candidate slot generation in `<5ms` per day.
- **NFR-002 (Fail Loud)**: Missing practitioner schedule or invalid date ranges must surface explicit errors.
- **NFR-003 (Clean Code)**: Strictly adhere to Next.js 16 App Router, React 19, TypeScript strict mode, no `any`.
