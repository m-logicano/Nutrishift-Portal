# Implementation Plan: Modern Clinical Calendar View for Reception Desk

**Branch**: `026-calendar-view-modernization` | **Date**: 2026-11-06 | **Spec**: [specs/026-calendar-view-modernization/spec.md](file:///c:/wamp64/www/Nutrishift-Portal/specs/026-calendar-view-modernization/spec.md)

**Input**: Feature specification from `specs/026-calendar-view-modernization/spec.md`

---

## Summary

The Reception Appointments Desk calendar view (`/admin/appointments?tab=calendar`) currently suffers from a dark-theme mismatch (`bg-slate-950`), cramped day cells, illegible text collisions, a static legend, and lack of direct booking actions. 

This plan overhauls the calendar view into an **executive, modern, light clinical calendar** matching the portal's design system:
1. **Light Theme Transformation**: High-contrast white surfaces (`bg-white`), slate borders (`border-slate-200/90`), emerald branding accents (`emerald-600`), and warm gold active rings (`#C59B48`).
2. **Interactive Status Legend**: Clickable legend chips (`الكل`, `متاح`, `حجز جزئي`, `مكتمل`) that dynamically highlight matching days while subtly dimming non-matching days.
3. **Day Inspector with Direct Booking CTA**: Clicking any day opens an inspector panel featuring a primary `"حجز موعد في هذا اليوم"` button that triggers `QuickAppointmentDialog` with the selected date pre-filled.
4. **Glassmorphic Radix Tooltip**: Restyled `DayCapacityTooltip` with white translucent styling and clear capacity progress bars.
5. **Full Copy Centralization**: All new Arabic and English strings centralized in `src/copy/appointments.ts`.

---

## Technical Context

**Language/Version**: TypeScript 5.x / Next.js 16 (App Router) / React 19  
**Primary Dependencies**: `@radix-ui/react-hover-card`, `lucide-react`, `tailwind-merge` (`cn`), `zod`  
**Storage**: ERPNext Healthcare v15 (MariaDB), Redis (distributed caches and slot holds)  
**Testing**: Vitest (`pnpm test`), React Testing Library  
**Target Platform**: Responsive Web (desktop & tablet clinical reception workstations)  
**Project Type**: Next.js App Router Web Application  
**Performance Goals**: Calendar month grid renders in <100ms; tooltip renders in <150ms; smooth 60fps CSS transitions  
**Constraints**: RTL first (`dir="rtl"`), zero hardcoded strings (`APPOINTMENTS_COPY`), strict TypeScript (`no any`), fail-loud error boundaries  
**Scale/Scope**: 35–42 day cells per monthly view, up to 100 appointments per day, 5–10 active practitioners  

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Requirement | Assessment | Compliance |
| :--- | :--- | :--- | :---: |
| **I. Fail Loud** | Never silently swallow API or action failures | Explicit error alerts and toast notifications if `getPractitionerDayStatusAction` or `getAppointmentsListAction` fails | **PASS** |
| **II. No Hardcoded Values** | All copy and thresholds centralized | All strings added to `src/copy/appointments.ts` under `calendar` and `dayStatus`; time formatting through `src/lib/formatters/time.ts` | **PASS** |
| **III. Plan Before Act** | Documented alignment before execution | Complete specification (`spec.md`), research (`research.md`), data model (`data-model.md`), contracts (`contracts/`), and quickstart guide (`quickstart.md`) | **PASS** |
| **IV. Non-Destructive External Integration** | Respect vendor ERPNext schema and controllers | Reads through standard server actions; zero schema migrations or DocType modifications | **PASS** |
| **V. SOLID Architecture** | View vs Component separation, modularity | Presentation component in `src/components/admin/`; isolated Radix popover wrapper; booking dialog triggered via callback | **PASS** |
| **VI. Strict Type Safety** | TypeScript `strict: true`, no `any` | Fully typed with domain interfaces from `@/modules/appointments/domain/appointment.types` | **PASS** |
| **VII. Quality Gate** | Automated test verification | Unit tests for calendar rendering, legend filtering, and verification via `pnpm lint && pnpm type-check && pnpm test && pnpm build` | **PASS** |

---

## Project Structure

### Documentation (this feature)

```text
specs/026-calendar-view-modernization/
├── spec.md              # Feature specification
├── plan.md              # Implementation plan (this file)
├── research.md          # Architectural decisions & theme migration strategy
├── data-model.md        # Entities, day statuses, client state interfaces
├── quickstart.md        # Validation scenarios & quality gate
└── contracts/
    └── calendar-view.contract.ts  # Component props & action contracts
```

### Source Code Impact

```text
src/
├── components/admin/
│   ├── AppointmentsCalendarView.tsx   # Overhaul to light theme, interactive legend, inspector drawer
│   ├── DayCapacityTooltip.tsx         # Redesign Radix HoverCard into light executive theme
│   └── AppointmentsDeskManager.tsx    # Wire onRequestBookingForDate callback to QuickAppointmentDialog
├── copy/
│   └── appointments.ts                # Add centralized Arabic/English copy for calendar & day inspector
└── test/components/admin/
    └── AppointmentsCalendarView.test.tsx # Component tests for theme, legend filtering, and inspector
```

---

## Phase Breakdown & Tasks Overview

### Phase 0: Outline & Research *(Completed)*
- Resolved theme styling mismatch and approved executive light clinical palette.
- Formulated interactive legend filtering logic (opacity dimming vs cell removal).
- Formulated Day Inspector quick booking modal integration.
- Documented findings in `specs/026-calendar-view-modernization/research.md`.

### Phase 1: Design & Contracts *(Completed)*
- Extracted and formalized `DayStatusSummary`, `DayCapacityStatus`, and `CalendarFilterState` in `data-model.md`.
- Formulated component props and server action interfaces in `contracts/calendar-view.contract.ts`.
- Documented step-by-step verification scenarios in `quickstart.md`.

### Phase 2: Implementation (Scheduled for `/speckit-implement`)
1. **Copy Centralization**: Update `src/copy/appointments.ts` with new calendar keys (`legendFilter*`, `dayInspector*`, `bookOnThisDay`, `emptyDayCta`).
2. **DayCapacityTooltip Redesign**: Restyle popover to light glassmorphic card with capacity progress bars.
3. **AppointmentsCalendarView Redesign**:
   - Rewrite container, weekday headers, and day cells using the executive white theme.
   - Implement interactive legend chips and highlight state.
   - Rebuild Day Inspector drawer with status chips and `"حجز موعد في هذا اليوم"` button.
4. **AppointmentsDeskManager Wiring**: Connect calendar callback to open `QuickAppointmentDialog` with pre-filled date.
5. **Testing & Verification**: Create component tests and run `pnpm lint && pnpm type-check && pnpm test && pnpm build`.
