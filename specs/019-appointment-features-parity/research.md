# Phase 0: Research & Architecture Decisions

**Feature**: `019-appointment-features-parity`
**Status**: Completed

---

## 1. Conflict Metadata Resolution & Slot Generation

### Decision
Extend `BookedInterval` in `src/modules/appointments/domain/slot-generator.ts` and `getBookedIntervals` in `src/modules/appointments/infrastructure/appointment.repo.ts` to include metadata:
- `id`: Appointment name/ID
- `patientName`: Patient full name
- `patientId`: Patient ID / code
- `serviceName`: Billing item / service name
- `status`: Scheduled, Checked In, In Examination, etc.
- `startMinutes`, `endMinutes`

### Rationale
In `mdiprove-local`, `TimeSlotService::preprocessAppointmentIntervals` mapped every appointment into a lightweight interval array with patient names, formatted times, and statuses. Then `calculateCombinedSlotStatus` used simple integer comparisons (`interval['start_ts'] < slotEndTs && interval['end_ts'] > slotStartTs`) to collect conflicts. In `Nutrishift-Portal`, `getBookedIntervals` previously discarded the patient name and service name. Enriching `BookedInterval` at the repository query level requires zero extra database round-trips (ERPNext fields are already retrieved or trivial to include in `fields=[...]`), and in-memory overlap evaluation adds `<1ms` computation.

### Alternatives Considered
- *Separate query on slot hover*: Would incur network latency (50-200ms) every time a receptionist moves their mouse over a slot, causing noticeable lag.
- *Client-side filtering*: Requires sending raw patient lists to unauthenticated clients, violating security/HIPAA rules. Calculating conflicts strictly inside authenticated server actions satisfies least-privilege security.

---

## 2. Interactive Popover / Tooltip UI Mechanism

### Decision
Use `@radix-ui/react-popover` or `@radix-ui/react-tooltip` with Tailwind CSS and Framer Motion micro-interactions, wrapped in a dedicated `SlotConflictCard` widget.

### Rationale
In `mdiprove-local`, Bootstrap 5 `data-bs-toggle="popover"` was used with jQuery. In `Nutrishift-Portal` (React 19, Next.js 16), Radix UI primitives are already installed and provide accessible keyboard navigation, portal containment, collision-aware auto-placement (`top`, `bottom`, `sideOffset`), and zero layout shifts.

### Alternatives Considered
- *Native HTML `title` attribute*: Lacks formatting, cannot render badges, status icons, or Arabic/English bilingual styling.
- *Custom absolute positioned `div` on CSS `:hover`*: Prone to being clipped by overflow containers (`overflow-hidden` or modal boundaries).

---

## 3. Calendar View Implementation (Month & Week Grid)

### Decision
Implement a native Next.js Server Component + Client Component Month/Week visual grid in `AppointmentsDeskManager` (or sub-view `AppointmentsCalendarView.tsx`) utilizing standard CSS Grid and date utilities from `date-fns` and `@/lib/timezone`.

### Rationale
In `mdiprove-local`, FullCalendar v5 was loaded via heavy script bundles (`~500KB`). A modular React CSS Grid calendar view provides instant first paint, complete theme cohesion with Nutrishift's design system (Emerald + Slate + Gold), zero external bundle bloat, and seamless integration with existing Next.js App Router state and Server Actions.

### Alternatives Considered
- *FullCalendar React package*: Introduces heavy legacy DOM-manipulation dependencies and SSR hydration mismatches in React 19.

---

## 4. Day Status Engine (`getPractitionerDayStatus`)

### Decision
Create `getPractitionerDayStatusAction(practitionerId, startDate, endDate)` that calculates total clinic minutes vs booked minutes per day across the specified range, classifying each day as:
- `'available'`: > 50% capacity free
- `'partially_reserved'`: 1% to 99% booked
- `'fully_reserved'`: 100% capacity occupied or no remaining slots
- `'no_schedule'`: Day off / no working windows

### Rationale
Directly mirrors `AppointmentDayStatusService.php` from `mdiprove-local` (lines 19-138), supplying the exact counts (`free_minutes`, `reserved_minutes`, `total`, `counts` by status) necessary to power date-picker badges and month-view capacity ribbons.
