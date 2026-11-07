# Feature Specification: Modern, Elegant, Interactive Clinical Calendar View for Reception Desk

**Feature Branch**: `026-calendar-view-modernization`  
**Created**: 2026-11-06  
**Status**: Ready for Implementation  
**Target View**: `http://localhost:3001/admin/appointments?tab=calendar`  

---

## 1. Executive Summary & Problem Statement

The Reception Appointments Desk (`/admin/appointments`) includes a calendar tab (`?tab=calendar`) intended to allow receptionists, doctors, and clinic supervisors to oversee practitioner schedules, monthly/weekly capacity, and appointment density across time.

However, the existing implementation suffers from critical UI/UX shortcomings:
1. **Severe Design System Mismatch (Dark vs Light Aesthetic)**:
   - The entire clinic portal (`AppointmentsDeskManager`, directory tables, financial ledger, patient modals) uses an executive, luminous clinical design system: pure white cards (`bg-white`), slate borders (`border-slate-200/90`), emerald branding accents (`emerald-600/700`), warm gold badges (`#C59B48` / `amber-500`), and high-contrast dark typography (`text-slate-900`).
   - In stark contrast, `AppointmentsCalendarView` and `DayCapacityTooltip` were hardcoded using a pitch-black/dark slate palette (`bg-slate-950`, `bg-slate-900`, `border-slate-800`), causing it to look unstyled, disconnected, and visually abrasive.
2. **Poor Legibility & Crammed Information**:
   - Day numbers lacked presence and visual hierarchy.
   - Text inside day cells (e.g. `Available Time: 12 س0د` and `apts 7 Partially Reserved`) was horizontally compressed, resulting in text collisions and illegible overlapping.
   - Difficult at a glance to distinguish between **fully booked days**, **partially booked days**, **open days**, and **clinic off-days** (Fridays / weekends).
3. **Missing Interactivity & Operational Friction**:
   - **No Direct Booking from Calendar**: When receptionists spot an available day or slot, they cannot book directly from the calendar. They must remember the date, switch views, or navigate away.
   - **Static Legend**: The status indicators cannot be clicked to filter or highlight corresponding days.
   - **Basic Day Details Panel**: Clicking a day opened a plain dark list with no status breakdown, no quick search or status filter chips, and no quick check-in actions.

This feature overhauls the calendar view into an **executive, modern, elegant, and interactive clinical calendar** perfectly synchronized with the Nutrishift design system.

---

## 2. User Scenarios & Testing *(mandatory)*

### User Story 1 - Modern Executive Clinical Grid & Visual Distinction (Priority: P1)

**As a** clinic receptionist or admin,  
**I want to** view a clean, luminous, and beautifully structured calendar matching the clinic portal design,  
**So that** I can instantly read day numbers, distinguish capacity states, and assess schedule availability at a glance.

**Why this priority**: Core visual and cognitive usability. The receptionist spends hours managing appointments and needs immediate, clear status differentiation without visual strain.

**Independent Test**: Load `/admin/appointments?tab=calendar`. Verify pure white card theme, clear emerald/amber/red/slate status pills, prominent day badges, and smooth hover elevation.

**Acceptance Scenarios**:
1. **Given** a practitioner has available hours on a day with 0 bookings,  
   **When** viewing the month grid,  
   **Then** the cell displays an emerald dot/pill, formatted remaining time (e.g., `متاح 4س 0د`), an empty capacity bar, and a soft emerald hover border.
2. **Given** a practitioner is 100% booked on a specific date,  
   **When** viewing the month grid,  
   **Then** the cell displays a soft rose/red badge (`مكتمل الحجز`), a full red capacity bar, and distinct high-contrast styling.
3. **Given** a clinic off-day (e.g., Friday or no doctor schedule),  
   **When** viewing the calendar,  
   **Then** the cell renders with a subtle muted pattern, slate badge (`عطلة العيادة`), and distinct non-clickable/neutral styling.

---

### User Story 2 - Interactive Status Legend & Instant Highlighting (Priority: P2)

**As a** receptionist,  
**I want to** click on status pills in the calendar legend (`الكل`, `متاح`, `حجز جزئي`, `مكتمل`),  
**So that** matching days on the calendar are immediately highlighted while irrelevant days are subtly dimmed.

**Why this priority**: Speeds up finding days with open slots when patients call asking for upcoming availability.

**Independent Test**: Click the "متاح" legend chip. Verify only available days are highlighted, and clicking "الكل" restores default view.

**Acceptance Scenarios**:
1. **Given** the calendar is loaded,  
   **When** the user clicks "متاح" in the legend bar,  
   **Then** days with available capacity gain an active emerald border, and days with full booking or no schedule are dimmed.
2. **Given** an active filter is selected,  
   **When** the user clicks "الكل" or re-clicks the active filter,  
   **Then** all days return to normal opacity.

---

### User Story 3 - Interactive Day Inspector with Direct Booking Action (Priority: P1)

**As a** receptionist,  
**I want to** click any day on the calendar to open an interactive Day Inspector drawer with full details and a "حجز موعد في هذا اليوم" button,  
**So that** I can view all booked patients for that date and book a new appointment on that exact date with one click.

**Why this priority**: Solves the biggest workflow friction point between calendar exploration and appointment booking.

**Independent Test**: Click any working day (e.g. tomorrow). Verify the Day Inspector opens with formatted Arabic date, appointment list, status filter chips (`الكل`, `بالعيادة`, `مجدول`, `في الكشف`, `مكتمل`), and clicking "حجز موعد في هذا اليوم" opens `QuickAppointmentDialog` with the date pre-filled.

**Acceptance Scenarios**:
1. **Given** a day is selected,  
   **When** the Day Inspector renders,  
   **Then** it displays total appointment count, status breakdown chips, and clear appointment cards with patient name, time, service, and status.
2. **Given** a day is selected,  
   **When** the user clicks "حجز موعد في هذا اليوم",  
   **Then** `QuickAppointmentDialog` opens with `selectedDate` pre-populated to the clicked day.

---

### User Story 4 - High-Contrast Glassmorphic Day Tooltip (Priority: P2)

**As a** user hovering over any day cell,  
**I want to** see a clean, modern white popover detailing clinic hours, reserved vs free minutes, and counts by appointment status,  
**So that** I get deep capacity telemetry without needing to click.

**Why this priority**: Rapid schedule inspection without altering current view state.

**Independent Test**: Hover over any cell in the calendar. Verify `DayCapacityTooltip` renders a white card with drop shadow, occupancy percentage bar, and breakdown by status.

---

## 3. Edge Cases & Safeguards

- **Switching Months / Doctors**: When switching the active doctor or navigating to a previous/next month, clear or gracefully adjust the selected day if it falls outside the active range.
- **Empty Days**: Display an elegant empty state with an immediate CTA: *"لا توجد مواعيد مسجلة في هذا اليوم - اضغط هنا لحجز موعد جديد"*.
- **Slow Network / Loading States**: Show a clean subtle skeleton/spinner during capacity recalculation without blanking out the existing grid.
- **Weekend / Friday Formatting**: Highlight weekend/off days with clear visual cues so receptionists do not accidentally attempt to book off-hours.

---

## 4. Requirements & Non-Negotiables

### Functional Requirements
- **FR-001**: Calendar MUST use the white executive clinical design system (`bg-white`, `border-slate-200/90`, `text-slate-900`, `emerald-600` primary).
- **FR-002**: Day cells MUST include prominent day numbers, status pill, visual capacity progress bar, and available time badge.
- **FR-003**: Day cells MUST support interactive click selection with amber/golden active flare (`#C59B48`).
- **FR-004**: Legend bar MUST be interactive and allow filtering/highlighting calendar days by status.
- **FR-005**: Day Inspector MUST feature a "حجز موعد في هذا اليوم" CTA opening `QuickAppointmentDialog` with `initialDate` set.
- **FR-006**: Day Inspector MUST provide status filter chips to filter the day's appointments.
- **FR-007**: `DayCapacityTooltip` MUST be restyled to match the light theme with crisp high contrast.
- **FR-008**: All UI copy MUST be centralized in `src/copy/appointments.ts` (Constitution Principle II).
- **FR-009**: TypeScript `strict: true` compliance with zero `any` types (Constitution Principle VI).
