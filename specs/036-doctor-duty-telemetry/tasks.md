# Tasks: Doctor Duty Telemetry Cockpit Refinements

**Branch**: `036-doctor-duty-telemetry` | **Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md)

## Phase 1: Contracts & Localization Setup

- [x] **TASK-001**: Extend `DoctorDutyTimelineGaugeProps` and `DoctorDutyTelemetryCardProps` in contracts and copy
  - **Files**: `specs/025-doctor-duty-card-and-tv-signage/contracts/doctor-duty-telemetry.contract.ts`, `src/copy/tv-display.ts`
  - **Description**: Add `waitingQueueCount`, `remainingCount`, `punctualityPercentage` to gauge contract, add practitioner selection props to telemetry card contract, and centralize Arabic copy strings (`allClinics`, `allSpecialties`).

## Phase 2: Component Implementation

- [x] **TASK-002**: Relocate live queue metrics into `DoctorDutyTimelineGauge`
  - **Files**: `src/components/admin/queue/DoctorDutyTimelineGauge.tsx`
  - **Description**: Render live waiting queue count, remaining count, and punctuality score directly inside the "مسار الدوام الفعلي اليوم" card with compact styling.

- [x] **TASK-003**: Refactor `DoctorDutyTelemetryCard` for compact sizing, doctor filter, and text deletion
  - **Files**: `src/components/admin/queue/DoctorDutyTelemetryCard.tsx`
  - **Description**: Scale down container and 6 bento cards to compact size, delete `"تحديث فوري عبر نظام البصمة وجدول المواعيد"`, eliminate redundant bottom footer strip, integrate header doctor dropdown filter, and handle `"جميع الأطباء"` cleanly without `عيادة [--]`.

- [x] **TASK-004**: Wire cockpit doctor selector and aggregated schedules in `LiveQueueBoard`
  - **Files**: `src/components/admin/LiveQueueBoard.tsx`
  - **Description**: Compute aggregated schedule bounds (earliest start, latest end) when `selectedPractitioner === 'all'`, merge all appointment practitioners into `allAvailablePractitioners`, and connect `onSelectPractitioner` to synchronize with queue filtering.

## Phase 3: Verification & Test Suite

- [x] **TASK-005**: Update unit tests and verify quality gates
  - **Files**: `src/components/admin/queue/DoctorDutyTelemetryCard.test.tsx`
  - **Description**: Add test assertions for compact styling classes, absence of deleted tagline, presence of live metrics inside the timeline card, and doctor filter behavior. Run `pnpm test`.
