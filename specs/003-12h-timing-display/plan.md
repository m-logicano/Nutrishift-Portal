# Implementation Plan: 12-Hour View for Timing Across System

**Branch**: `003-12h-timing-display` | **Date**: 2026-11-01 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/003-12h-timing-display/spec.md`

## Summary

This feature unifies and standardizes time presentation across the Nutrishift portal into a clean, localized 12-hour format (`2:30 م` / `2:30 PM`). It establishes a centralized, high-performance, deterministic formatting utility (`src/lib/formatters/time.ts`) and updates all patient-facing and administrative surfaces (Live Queue Board, Reception Slot Grid, Appointments Directory, Booking Modals, Rescheduling Dialogs, and Notification templates) while strictly maintaining canonical 24-hour time representation in backend APIs, ERPNext Doctypes, and Redis slot caching.

---

## Technical Context

**Language/Version**: TypeScript 5.x / Node.js 20+

**Primary Dependencies**: Next.js 15 (App Router), React 19, Tailwind CSS, Lucide React, Vitest

**Storage**:
- ERPNext v15 Healthcare DocTypes (`Patient Appointment`, `Sales Invoice` - storage remains canonical `HH:mm:ss`)
- Redis 7.x (temporary slot leases remain canonical `HH:mm`)
- PostgreSQL (audit logs & cache storage unchanged)

**Testing**: Vitest (`test/time-formatter.test.ts`)

**Target Platform**: Modern desktop & mobile web browsers (Cairo, MENA, and International users) + Node.js SSR runtime

**Project Type**: Full-stack Next.js Web Application

**Performance Goals**:
- Deterministic sub-millisecond string transformation (< 0.05ms per call)
- Zero SSR hydration mismatches
- 0 bytes added external dependencies

**Constraints**:
- Backend storage and API payloads MUST remain in 24-hour canonical format (`HH:mm` or `HH:mm:ss`).
- Formatter must handle null/undefined/invalid gracefully without throwing or defaulting to `12:00`.
- Egyptian/Arabic convention requires Latin digits with Arabic period markers (`ص` / `م`).

**Scale/Scope**:
- 1 centralized utility module (`src/lib/formatters/time.ts`)
- 1 backward-compatibility bridge (`formatSlotTime` in `ReceptionSlotGrid.tsx`)
- ~12 UI components across Admin Reception Desk, Live Queue Board, Patient Portal, and Notification templates
- 1 unit test suite (`test/time-formatter.test.ts`)

---

## Constitution Check

*GATE: Passed before Phase 0 research. Re-checked post Phase 1 design.*

- **Principle 1 (Simplicity First)**: PASSED. Deterministic string parser/formatter requires zero external dependencies, no complex date libraries, and simple math (`hours % 12 || 12`).
- **Principle 2 (Separation of Concerns)**: PASSED. Clear boundary between presentation (12-h display strings) and domain/data layer (24-h canonical transport/storage).
- **Principle 3 (Test-First & Verifiability)**: PASSED. Complete unit test coverage planned for boundary conditions (midnight, noon, single-digit minutes, null/empty) in `test/time-formatter.test.ts`.
- **Principle 4 (Observability & Safety)**: PASSED. Defensive fallbacks prevent hydration mismatch errors and render clean placeholders (`—`).

---

## Project Structure

### Documentation (this feature)

```text
specs/003-12h-timing-display/
├── spec.md              # Feature specification
├── plan.md              # Implementation plan (this document)
├── research.md          # Phase 0 architectural research & decisions
├── data-model.md        # Phase 1 presentation data models & interfaces
├── quickstart.md        # Phase 1 runnable validation scenarios & checklist
├── contracts/           # Phase 1 interface & component contracts
│   ├── time-formatter.contract.ts
│   └── ui-surfaces.contract.md
├── checklists/          # Quality verification checklists
│   └── requirements.md
└── tasks.md             # Phase 2 output (generated via /speckit-tasks)
```

### Source Code Architecture

```text
src/
├── lib/
│   ├── formatters/
│   │   └── time.ts                    # NEW: Centralized 12-hour parser & formatter
│   └── timezone.ts                    # Re-export time formatters for convenience
├── components/
│   ├── admin/
│   │   ├── LiveQueueBoard.tsx          # UPDATE: 12-h queue tickets, late arrivals, working hours
│   │   ├── AppointmentsDeskManager.tsx # UPDATE: 12-h shift hours badge
│   │   ├── AppointmentsDirectory.tsx   # UPDATE: 12-h appointment time column
│   │   ├── ReceptionSlotGrid.tsx       # UPDATE: re-export formatSlotTime, 12-h slot buttons
│   │   ├── QuickAppointmentDialog.tsx  # UPDATE: 12-h receipt preview and slot selection
│   │   ├── QuickBookingForm.tsx        # UPDATE: 12-h summary strip
│   │   ├── PatientDetailsTabs.tsx      # UPDATE: 12-h encounter/appointment history
│   │   └── BookingSuccessView.tsx      # UPDATE: clean 12-h time display
│   └── portal/
│       ├── AppointmentBookingModal.tsx # UPDATE: 12-h slot buttons, hold banner, summary
│       └── AppointmentsWidget.tsx      # UPDATE: 12-h consultation cards & reschedule modal
├── modules/
│   ├── appointments/
│   │   ├── domain/
│   │   │   └── schedule-formatter.ts   # UPDATE: 12-h working window ranges
│   │   └── application/
│   │       ├── book-appointment.action.ts       # UPDATE: 12-h formatted time in notification payload
│   │       └── reschedule-appointment.action.ts # UPDATE: 12-h formatted time in notification payload
│   └── notifications/
│       └── templates.ts                # UPDATE: email & WhatsApp notification time presentation
└── app/
    ├── admin/
    │   ├── dashboard/page.tsx          # UPDATE: 12-h appointment time list
    │   └── ops/page.tsx                # UPDATE: 12-h worker heartbeat and audit timestamps
test/
└── time-formatter.test.ts              # NEW: Vitest unit test suite for formatTime12h & formatTimeRange12h
```

**Structure Decision**: A single-repo Next.js web application architecture. Presentation logic is encapsulated in `src/lib/formatters/time.ts` and consumed across client and server components.

---

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| None | N/A | Pure function utility + component view updates only. |
