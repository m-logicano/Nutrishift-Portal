# Phase 0 Research: Full Day Schedule & Complete Appointment Details on Calendar Day Click

**Feature**: `035-calendar-day-full-data`  
**Date**: 2026-11-07  

---

## Decision 1: Query Scope for Day Inspector (Single Doctor vs Full Clinic)

### Context
In the existing calendar implementation, clicking a day card triggers `getAppointmentsListAction` with `practitionerId: selectedDoctorId`. If the clinic has 3 dietitians, the user only sees appointments for the doctor chosen in the top selector. However, front-desk staff frequently need to view the entire clinic's schedule for that day ("show full day data").

### Decision
Fetch all appointments for the clicked day without practitioner restriction (`getAppointmentsListAction({ date: selectedDayDate })`), and provide an in-inspector Doctor Filter (`الكل` + list of doctors present on that day).
- **Default selection**: Defaults to the practitioner selected at the top calendar level (for continuity), but offers a 1-click `الكل (جميع الأطباء)` button to instantly expand to the entire clinic schedule.
- **Card-level Doctor Badge**: When viewing all doctors or multiple doctors, each appointment card prominently displays the practitioner's name and avatar badge.

### Alternatives Considered
- *Strict single-doctor query*: Forces receptionists to close the drawer, change the top doctor dropdown, and re-open the day card. Rejected due to high operational friction.
- *Unfiltered always without doctor filter*: Clutters large multi-doctor clinics with 40+ appointments on a single day. Rejected. Combining full day fetch with in-drawer filtering provides maximum flexibility.

---

## Decision 2: Rich Operational Data Model on Appointment Cards

### Context
The user requested "to show full data" on clicking a day card. The current card only shows name, ID, time, service, and confirmation status.

### Decision
Include the complete set of operational fields from `TodayAppointmentItem`:
1. **Patient Communications**: `patientPhone` with clickable telephone (`tel:${phone}`) and WhatsApp (`https://wa.me/20${cleanPhone}`) buttons.
2. **Doctor & Specialty**: `practitionerName` with doctor badge.
3. **Financial Snapshot**: `paymentStatus` (`Paid`, `Unpaid`, `Partially Paid`), `netAmount`, `paidAmount`, and `paymentMode` (`Cash`, `Card`, `Vodafone Cash`).
4. **Queue & Timing Telemetry**: `queueSequence` (e.g. `#4`), `checkInTimestamp`, and `slotAfterDelay` (if doctor delay is active).
5. **Notes & Clinical Reasons**: `notes` displayed in a compact, collapsible or callout badge.
6. **Confirmation Status**: Interactive toggle between `Confirmed` (مؤكد ✓) and `Unconfirmed` (قيد التأكيد ⏳).

### Alternatives Considered
- *Modal popup with tabs*: Opens a full modal overlay over the calendar. While powerful, a full modal disconnects the receptionist from the calendar context. An expandable, auto-scrolled in-page Day Inspector preserves the spatial calendar context while providing full card density.

---

## Decision 3: Front-Desk Lifecycle Actions in Day Inspector

### Context
When receptionists see patients arriving or need to confirm bookings, they shouldn't need to leave the calendar.

### Decision
Directly wire standard receptionist lifecycle actions into the Day Inspector:
- `Check In` (تسجيل حضور): Uses `updateAppointmentStatusAction(id, 'Checked In')`.
- `Confirm / Unconfirm`: Uses `updateConfirmationStatusAction(id, newStatus)`.
- `Start Visit` (بدء الكشف الآن): Already supported via `onStartVisit`.
- `Directory Deep-Link`: "عرض في سجل المواعيد الكامل" CTA button invoking `onSwitchToDirectory(date)`.

### Rationale
Reusing existing, well-tested Server Actions ensures zero business logic duplication and guarantees ERPNext MariaDB synchronization with optimistic client updates.

---

## Decision 4: Viewport Ergonomics & Auto-Scroll

### Context
A monthly calendar grid spans 5 to 6 rows. When a receptionist clicks a day in the first or second row, the Day Inspector renders at the bottom of the grid, which may be located off-screen on standard desktop displays.

### Decision
Attach a `useRef<HTMLDivElement>` to the Day Inspector container. Whenever `selectedDayDate` transitions from null to a valid date, execute:
```typescript
inspectorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
```
This guarantees immediate visual awareness and zero scrolling frustration.
