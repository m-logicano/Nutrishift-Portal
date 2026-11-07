# Research & Architectural Decisions: Modern Clinical Calendar View

**Feature**: `026-calendar-view-modernization`  
**Date**: 2026-11-06  
**Status**: Completed  

---

## 1. Design System Alignment & Theme Migration

### Decision
Migrate `AppointmentsCalendarView` and `DayCapacityTooltip` from dark theme palette (`bg-slate-950`, `bg-slate-900`, `border-slate-800`, `text-slate-400`) to the portal's standard **Executive Light Clinical Design System**:
- Base surfaces: `bg-white`, `bg-slate-50/50`, `border-slate-200/90`
- Typography: `text-slate-900` (headings), `text-slate-600` (body), `text-slate-400` (subtle)
- Brand accents:
  - Primary / Available: Emerald `emerald-600` / `bg-emerald-50` / `border-emerald-200`
  - Selected day: Gold `bg-[#C59B48]` / `text-white` / `ring-[#C59B48]/40`
  - Partial Booking: Amber `text-amber-800` / `bg-amber-50` / `border-amber-200`
  - Fully Booked: Rose `text-rose-800` / `bg-rose-50` / `border-rose-200`
  - Off-Day / No Schedule: Slate `text-slate-400` / `bg-slate-100/60` / `border-slate-200/60`

### Rationale
The entire NutriShift admin portal (`AppointmentsDeskManager`, `AppointmentsDirectory`, `QuickAppointmentDialog`, financial hub) uses a luminous, high-contrast, clean white clinical aesthetic. Having the calendar view in pitch black caused severe visual dissonance, illegible text collisions on compact day cells, and inconsistent UX.

### Alternatives Considered
- *Dark mode toggle for the entire portal*: Rejected. The clinic staff operates in high-ambient-light reception desks and clinic rooms; the portal is standardized on the executive light theme.
- *Hybrid dark card on light background*: Rejected. Looks like an unstyled third-party widget embedded via iframe.

---

## 2. Interactive Status Legend & Quick Day Highlighting

### Decision
Implement client-side interactive status filtering in the calendar legend:
- Filter options: `all` | `available` | `partially_reserved` | `fully_reserved`
- Clicking any status chip toggles highlighting:
  - Matching day cells remain full opacity (`opacity-100`) with an accented focus ring.
  - Non-matching day cells are gently muted (`opacity-35 scale-[0.98] transition-all duration-200`).
  - Clicking `all` or re-clicking the active chip clears the filter.

### Rationale
Receptionists frequently receive inbound calls asking: *"What is the earliest day Dr. [Name] has open slots?"* An interactive legend lets them spot available days in under 1 second without reading every individual cell.

### Alternatives Considered
- *Hiding non-matching days completely*: Rejected. A monthly calendar grid relies on strict 7-column weekday topology. Hiding cells creates jagged gaps and destroys date perception.

---

## 3. Seamless Calendar-to-Booking Workflow (Day Inspector Action)

### Decision
Enhance the Day Inspector panel when a day cell is clicked:
1. Header displays full Arabic date formatted via `Intl.DateTimeFormat('ar-EG-u-nu-latn')`.
2. Primary CTA: `"حجز موعد في هذا اليوم"` (Book Appointment for this Day) featuring a `CalendarPlus` icon.
3. Clicking the CTA opens `QuickAppointmentDialog` with `initialDate={selectedDayDate}` pre-filled.
4. Filter chips inside the inspector (`الكل`, `مكتمل`, `في الكشف`, `بالعيادة`, `مجدول`) to quickly filter the selected day's appointment list.

### Rationale
Previously, finding an open day on the calendar required the receptionist to remember the date, switch back to the Directory or Booking tab, and re-select the date manually. Direct action eliminates 3-4 unnecessary clicks and cognitive load.

### Alternatives Considered
- *In-cell "+" button*: Rejected. Day cells in a 35-cell grid are too small (especially on laptops/tablets) to fit interactive buttons without misclicks.

---

## 4. Radix HoverCard Tooltip Theme Overhaul

### Decision
Refactor `DayCapacityTooltip` (`@radix-ui/react-hover-card`):
- Replace dark popover (`bg-slate-950 border-slate-800 text-white`) with light executive card (`bg-white/95 backdrop-blur-md border-slate-200/90 shadow-xl text-slate-900`).
- Render clear progress bars for capacity utilization (`reservedMinutes / totalClinicMinutes`).
- Display status breakdown badges with high-contrast text and icons.

### Rationale
Allows instant schedule telemetry on hover without visual clashing or eye strain.

---

## 5. Copy Centralization Compliance (Constitution Principle II)

### Decision
All new or revised UI strings for calendar view, legend chips, Day Inspector buttons, and tooltips are centralized in `src/copy/appointments.ts` under:
- `APPOINTMENTS_COPY.ar.calendar`
- `APPOINTMENTS_COPY.en.calendar`
- `APPOINTMENTS_COPY.ar.dayStatus`
- `APPOINTMENTS_COPY.en.dayStatus`

### Rationale
Mandatory compliance with Constitution Principle II: No hardcoded copy or magic strings inline.
