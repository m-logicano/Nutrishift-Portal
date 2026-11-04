# Feature Specification: 12-Hour View for Timing Across System

**Feature Branch**: `003-12h-timing-display`

**Created**: 2026-11-01

**Status**: Draft

**Input**: User description: "NEED TO APPLY 12-h view for timing across system"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Receptionist & Clinical Staff 12-Hour Daily Operations (Priority: P1)

As a clinic receptionist or doctor using the Nutrishift admin portal (Live Queue Board, Reception Slot Grid, Appointments Directory, and Dashboard),
I want all appointment times, clinic working hours, and slot grids displayed in a clean 12-hour format (e.g., `2:30 م` or `10:15 ص` in Arabic, `2:30 PM` or `10:15 AM` in English)
So that I can quickly read schedules, coordinate patient arrivals, and communicate times without calculating 24-hour conversions or making scheduling errors.

**Why this priority**: Reception and doctor queues process patient arrivals in real time. Ambiguous or 24-hour formats (e.g., confusing `15:00` with 5 PM instead of 3 PM) directly cause missed appointments, walk-in scheduling errors, and operational delays.

**Independent Test**: Can be fully tested by opening the Live Queue Board, Reception Slot Grid, and Appointments Directory for today's schedule and confirming that every appointment time, queue item, and slot button renders in 12-hour format with appropriate period indicators (`ص`/`م` or `AM`/`PM`).

**Acceptance Scenarios**:

1. **Given** an appointment scheduled at `14:30:00` in Arabic locale, **When** viewed on the Live Queue Board, Appointments Directory, or Reception Slot Grid, **Then** the time displays as `2:30 م` (with Latin numerals).
2. **Given** an appointment scheduled at `09:15:00` in English locale, **When** viewed on any admin desk view, **Then** the time displays as `9:15 AM`.
3. **Given** clinic working hours stored as `09:00` to `21:00`, **When** displayed in the reception header badge and queue board banner, **Then** they render as `9:00 ص – 9:00 م` (or `9:00 AM – 9:00 PM`).
4. **Given** an appointment with no valid time or null timestamp, **When** rendered on any table or card, **Then** it shows a clean fallback `—` without throwing an error or defaulting to an incorrect time like `12:00 م`.

---

### User Story 2 - Patient Portal Booking & Consultation Schedule (Priority: P1)

As a patient or prospective client booking an appointment or reviewing my consultations on the Nutrishift portal,
I want available time slots, booking confirmation dialogs, and active/past appointment cards displayed in 12-hour format,
So that I can effortlessly select suitable consultation times and clearly know when to attend without mistaking morning for afternoon or evening slots.

**Why this priority**: The patient booking funnel and dashboard are customer-facing conversion points. Patients unfamiliar with 24-hour military notation often select the wrong slot or miss appointments when slots are labelled `13:30`, `17:00`, etc.

**Independent Test**: Can be tested by opening the patient booking modal and rescheduling dialog, verifying slot picker buttons display `12-h` times (e.g. `2:00 م`), and inspecting the patient dashboard consultation cards.

**Acceptance Scenarios**:

1. **Given** available appointment slots generated for an afternoon shift (e.g. `13:00` through `19:00`), **When** displayed in `AppointmentBookingModal` and `AppointmentsWidget` reschedule picker, **Then** all slot buttons display as `1:00 م`, `1:30 م`, etc.
2. **Given** a patient has booked a consultation for `18:30:00`, **When** viewing the Upcoming Consultations card on the patient home/portal, **Then** the card displays `6:30 م (30 دقيقة)` alongside the consultation date.
3. **Given** a temporary 2-minute slot hold acquired for `15:00`, **When** the reservation banner appears, **Then** it shows `تم حجز الموعد (3:00 م) مؤقتاً` instead of `(15:00)`.

---

### User Story 3 - Outbound Notifications & Transactional Receipts (Priority: P2)

As a patient receiving email/WhatsApp appointment confirmations or a receptionist generating payment receipts,
I want the appointment time and payment timestamp to be communicated in a human-friendly 12-hour format,
So that the message is immediately clear when read on mobile devices.

**Why this priority**: External notifications and printed/shared receipts persist in the patient's records and chat history. Providing 12-hour format prevents customer confusion when arriving at the clinic.

**Independent Test**: Can be tested by triggering an appointment booking or viewing a receipt print preview, verifying that the generated message or rendered receipt displays `2:30 م` / `2:30 PM`.

**Acceptance Scenarios**:

1. **Given** an appointment booked for slot `16:00`, **When** the confirmation notification payload is generated, **Then** the `startTime` variable passed to the email template renders as `4:00 م` (or localized 12-h format).
2. **Given** a payment transaction completed at 17:45, **When** the receipt preview or WhatsApp share message is generated, **Then** the time reads `5:45 م`.

---

### Edge Cases

- **Midnight (`00:00:00` / `00:00`)**: Must format as `12:00 ص` (`12:00 AM`), not `0:00 ص`.
- **Noon (`12:00:00` / `12:00`)**: Must format as `12:00 م` (`12:00 PM`), not `0:00 م` and not `12:00 ص`.
- **Single digit minutes (`14:05`)**: Must retain two digits for minutes: `2:05 م` (not `2:5 م`).
- **Single digit hours (`09:30`)**: Standard presentation should display `9:30 ص` without leading zero by default, with an option for padded `09:30 ص` if required by fixed-width columns.
- **Varied input types**: Must reliably accept `HH:mm` (`"14:30"`), `HH:mm:ss` (`"14:30:00"`), ISO datetime strings (`"2026-11-01T14:30:00+02:00"` or `"2026-11-01T14:30:00Z"`), Date instances, and timestamp numbers.
- **Empty / Null / Corrupted input**: Inputs like `""`, `null`, `undefined`, `"invalid"` must safely return `"—"` or empty string without crashing or rendering false times (e.g. avoid turning empty string into `12:00 م`).
- **Data Integrity & Storage Immunity**: Time values sent to ERPNext API, stored in Redis slot leases, or passed in database queries MUST remain canonical 24-hour strings (`HH:mm` or `HH:mm:ss`). Only presentation layers convert to 12-hour strings.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST provide a centralized, standalone, pure time-formatting utility `formatTime12h` (and `formatTimeRange12h`) that converts any supported time representation to a localized 12-hour format.
- **FR-002**: System MUST format Arabic period markers using `ص` (AM) and `م` (PM) with standard Arabic-Western (Latin) numerals (`0-9`) to ensure consistent alignment and readability in medical dashboards.
- **FR-003**: System MUST format English period markers using `AM` and `PM`.
- **FR-004**: System MUST update all Admin Reception surfaces (`LiveQueueBoard`, `AppointmentsDeskManager`, `AppointmentsDirectory`, `ReceptionSlotGrid`, `QuickAppointmentDialog`, `QuickBookingForm`, `PatientDetailsTabs`, `BookingSuccessView`, `Dashboard`) to use the centralized 12-hour formatting utility.
- **FR-005**: System MUST update all Patient Portal booking and consultation surfaces (`AppointmentBookingModal`, `AppointmentsWidget`) to display time slots and scheduled consultation times in 12-hour format.
- **FR-006**: System MUST format working hours ranges (e.g., `09:00 – 21:00`) into 12-hour ranges (e.g., `9:00 ص – 9:00 م` / `9:00 AM – 9:00 PM`).
- **FR-007**: System MUST keep all underlying API requests, ERPNext Doctypes (`Patient Appointment`, `Sales Invoice`), Redis slot keys, and form submission payloads in canonical 24-hour format (`HH:mm` or `HH:mm:ss`).
- **FR-008**: System MUST format outbound appointment notification emails and WhatsApp reminders with 12-hour time values.

### Key Entities *(include if feature involves data)*

- **TimePresentation**: The display representation of a time instant, containing formatted hours (`1-12`), zero-padded minutes (`00-59`), and period marker (`ص`/`م` or `AM`/`PM`).
- **TimeRangePresentation**: The display representation of a start-to-end interval (e.g., working windows or shift duration).
- **TimeFormatOptions**: Configuration object specifying locale (`ar` | `en`), optional zero-padding for hours, optional seconds display, and custom fallback text for null/empty values.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of user-facing appointment times, slot picker buttons, queue tickets, and working hours badges across both admin and patient portals display in 12-hour format with period indicators.
- **SC-002**: Zero regression in appointment booking, slot leasing, or ERPNext synchronization (all server payloads and database mutations continue to transmit canonical 24-hour format).
- **SC-003**: Zero crashes or hydration mismatches caused by time formatting when rendering server or client components.
- **SC-004**: All unit tests for the centralized time-formatting utility pass with 100% branch coverage on boundary and edge cases (midnight, noon, single-digit minutes, null/empty values).

## Assumptions

- Clinic timezone is permanently anchored to `Africa/Cairo` (`CLINIC_TIMEZONE`).
- Arabic numerals displayed across the portal follow the standard established in the design system: Latin digits (`0-9`) with Arabic text labels (`ص` and `م`).
- Internal backend storage in ERPNext, PostgreSQL, and Redis uses standard ISO-8601 or 24-hour `HH:mm:ss` / `HH:mm` formats and will not be altered.
- Native HTML `<input type="time">` elements in settings forms retain their native browser time picker controls while their displayed labels/summaries use 12-hour notation.
