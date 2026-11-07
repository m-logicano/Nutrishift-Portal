# Implementation Plan: Full Day Schedule & Complete Appointment Details on Calendar Day Click

**Branch**: `035-calendar-day-full-data` | **Date**: 2026-11-07 | **Spec**: [specs/035-calendar-day-full-data/spec.md](specs/035-calendar-day-full-data/spec.md)

---

## Summary

When users click a day card in the Appointments Calendar View (`/admin/appointments?tab=calendar`), expand the Day Inspector into a comprehensive operational cockpit that delivers **full day data**:
1. Complete operational details on every appointment card: patient phone with direct call/WhatsApp triggers, practitioner name, financial/payment status badge and amounts, queue sequence, delay timing, notes, and confirmation toggle.
2. Multi-doctor schedule scope: query all appointments for the clicked day and provide an in-inspector doctor selector (`الكل (جميع الأطباء)` vs specific doctor).
3. In-place front-desk lifecycle actions: Check-in (`تسجيل حضور`), Confirm/Unconfirm toggle, and Start Visit.
4. Viewport auto-scroll (`scrollIntoView`) on day selection and a direct deep-link button (`عرض في سجل المواعيد الكامل`) to navigate to the Directory tab pre-filtered to that date.
5. 100% centralized localization via `src/copy/appointments.ts` adhering to Constitution Principle II (No hardcoded values).

---

## Technical Context

**Language/Version**: TypeScript 5.x, React 19, Next.js 16 (App Router)  
**Primary Dependencies**: Tailwind CSS, Lucide React, Zod  
**Storage**: ERPNext Healthcare v15 (MariaDB REST API)  
**Testing**: Vitest (`pnpm test`)  
**Target Platform**: Web (Desktop, Tablet, Mobile)  
**Project Type**: Healthcare Clinical Reception Web Application  
**Performance Goals**: Instant day card interaction (<50ms), smooth auto-scroll, optimistic UI updates  
**Constraints**: Zero hardcoded strings (`APPOINTMENTS_COPY`), strict TypeScript (`strict: true`, no `any`), RTL Arabic support  
**Scale/Scope**: 1-50 appointments per day per clinic branch  

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Evaluation | Status |
| :--- | :--- | :--- |
| **I. Fail Loud** | All status updates, confirmation toggles, and data loading errors will surface contextually via toast/alert notices. No silent catch blocks. | **PASS** |
| **II. No Hardcoded Values** | All labels, status strings, actions, and empty-state messages will be placed in `src/copy/appointments.ts` (Arabic & English). | **PASS** |
| **III. Plan Before Act** | Spec, Research, Data Model, Contracts, and Quickstart artifacts generated and aligned prior to code changes. | **PASS** |
| **IV. Non-Destructive Integration** | Reuses standard Server Actions (`getAppointmentsListAction`, `updateAppointmentStatusAction`, `updateConfirmationStatusAction`) communicating with ERPNext custom fields without modifying vendor schemas. | **PASS** |
| **V. SOLID Architecture** | `AppointmentsCalendarView` handles presentation & user interaction, delegating backend persistence to server actions and view navigation to parent `AppointmentsDeskManager`. | **PASS** |
| **VI. Strict Type Safety** | Fully typed using `TodayAppointmentItem`, `ClinicDefaults`, and strict TypeScript definitions. | **PASS** |
| **VII. Test-Driven Verification** | Validated via `test/appointments-calendar-view.test.tsx` and full suite test verification. | **PASS** |

---

## Project Structure

### Documentation (this feature)

```text
specs/035-calendar-day-full-data/
├── spec.md              # Feature specification & user stories
├── plan.md              # Implementation plan (this file)
├── research.md          # Phase 0 architectural & design decisions
├── data-model.md        # Phase 1 data entities and validation rules
├── quickstart.md        # Phase 1 runnable validation scenarios
├── contracts/           # Phase 1 contract interfaces
│   └── calendar-day-details.contract.ts
└── tasks.md             # Phase 2 actionable task breakdown (generated via /speckit-tasks)
```

### Source Code Impact

```text
src/
├── copy/
│   └── appointments.ts                        # Add copy tokens for full data, phone, billing, actions
├── components/admin/
│   ├── AppointmentsCalendarView.tsx           # Full day data rendering, multi-doctor filter, actions, auto-scroll
│   └── AppointmentsDeskManager.tsx            # Wire onSwitchToDirectory callback to pre-filter directory by date
test/
└── appointments-calendar-view.test.tsx        # Unit & contract tests for calendar day full data
```

---

## Phases

### Phase 0: Outline & Research (Complete)
- Evaluated single-doctor vs clinic-wide day query scope → Chose clinic-wide fetch with in-inspector filtering.
- Evaluated rich appointment card fields → Added phone, doctor, financial, notes, timing.
- Evaluated front-desk actions → Included Check-in, Confirmation toggle, and Directory deep-link.
- Evaluated viewport ergonomics → Implemented smooth `scrollIntoView` on day selection.
- Output: `specs/035-calendar-day-full-data/research.md`.

### Phase 1: Design & Contracts (Complete)
- Defined data model and entity interfaces in `specs/035-calendar-day-full-data/data-model.md`.
- Defined TypeScript interface contract in `specs/035-calendar-day-full-data/contracts/calendar-day-details.contract.ts`.
- Created end-to-end quickstart validation guide in `specs/035-calendar-day-full-data/quickstart.md`.
- Output: `data-model.md`, `contracts/calendar-day-details.contract.ts`, `quickstart.md`.

---

## Post-Design Constitution Re-Evaluation

All design artifacts strictly adhere to Constitution Principles I through VII. No architectural violations or risks detected.
Ready for task breakdown (`/speckit-tasks`) and execution (`/speckit-implement`).
