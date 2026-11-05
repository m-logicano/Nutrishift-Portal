---
description: "Task list for feature 013-dynamic-clinic-appointment-settings"
---

# Tasks: Dynamic & Scalable Clinic Appointment Settings

**Input**: Design documents from `specs/013-dynamic-clinic-appointment-settings/`  
**Prerequisites**: `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/dynamic-settings.contract.ts`, `quickstart.md`  

---

## Phase 1: Setup (Configuration Infrastructure)

**Purpose**: Create centralized configuration modules for appointments and queue engines per Rule §2 (No Hardcoded Values).

- [X] T001 [P] Create `src/config/appointments.ts` exporting `APPOINTMENTS_CONFIG` with pagination limits, cache TTLs, and domain fallback constants.
- [X] T002 [P] Create `src/config/queue.ts` exporting `QUEUE_CONFIG` with Redis TTL thresholds, key prefixes, and sorting sentinels.

---

## Phase 2: Foundational (Domain Statuses & Test Harness)

**Purpose**: Establish domain status groups and initial test coverage for dynamic settings.

**⚠️ CRITICAL**: Must complete before updating consumers to ensure invariant consistency.

- [X] T003 [P] Update `src/modules/appointments/domain/appointment.types.ts` to export canonical `TERMINAL_STATUSES` and `UNATTENDED_STATUSES` status arrays.
- [X] T004 [P] Create unit test suite in `test/appointment-dynamic-config.test.ts` validating configuration schemas, fallback chains, and domain status groups.

---

## Phase 3: User Story 1 - Centralized Appointments Configuration & Pagination (Priority: P1) 🎯 MVP

**Goal**: Make all appointment query lengths, pagination limits, and cache tags configurable across desk queries and repository lookups.

**Independent Test**: Pass custom limit parameters to `getAppointmentsList` and verify `APPOINTMENTS_CONFIG.pagination` is utilized in ERPNext query URLs.

- [X] T005 [US1] Update `getAppointmentsList` and `AppointmentFilters` in `src/modules/admin/appointment-desk.ts` to consume `APPOINTMENTS_CONFIG.pagination.defaultDeskPageSize` and support an optional `limit` parameter.
- [X] T006 [US1] Update `src/modules/appointments/infrastructure/appointment.repo.ts` to replace hardcoded `limit_page_length=200` with `APPOINTMENTS_CONFIG.pagination.defaultBatchPageSize`.

---

## Phase 4: User Story 2 - Dynamic Queue Engine & Redis TTLs (Priority: P1)

**Goal**: Centralize all Redis cache TTLs, lock expiries, and sorting sentinels in `QUEUE_CONFIG`.

**Independent Test**: Inspect Redis slot hold and queue state operations, verifying TTLs match `QUEUE_CONFIG.redisTtl` constants.

- [X] T007 [US2] Update `src/modules/appointments/infrastructure/queue.cache.ts` to use `QUEUE_CONFIG.redisTtl` for slot holds (`slotHoldSeconds`), queue state (`queueStateSeconds`), doctor delay (`doctorDelaySeconds`), and alert deduplication (`alertDedupSeconds`).
- [X] T008 [US2] Update `src/modules/appointments/application/recalculate-queue.job.ts` to replace magic number `9999` with `QUEUE_CONFIG.sorting.unrankedTieBreakerIndex` and use `APPOINTMENTS_CONFIG.pagination.defaultBatchPageSize`.

---

## Phase 5: User Story 3 - Dynamic Clinic Defaults & Status Alignment (Priority: P1)

**Goal**: Guarantee fallback durations, salutations, and practitioner titles resolve through dynamic clinic defaults and domain constants.

**Independent Test**: Query appointments with null durations and verify fallback resolves to `APPOINTMENTS_CONFIG.defaults.durationMinutes` without hardcoded literals.

- [X] T009 [US3] Update `getAppointmentsList` in `src/modules/admin/appointment-desk.ts` to replace hardcoded `'طبيب استشاري'` with `APPOINTMENTS_CONFIG.fallbacks.practitionerNameAr` and default duration with `APPOINTMENTS_CONFIG.defaults.durationMinutes`.
- [X] T010 [US3] Update `getBookedIntervals` in `src/modules/appointments/infrastructure/appointment.repo.ts` to replace hardcoded `30` with `APPOINTMENTS_CONFIG.defaults.durationMinutes` and filter by `TERMINAL_STATUSES`.
- [X] T011 [US3] Update `src/modules/appointments/application/get-available-slots.action.ts` to use `APPOINTMENTS_CONFIG.defaults.durationMinutes` as the baseline duration fallback.
- [X] T012 [US3] Update `src/modules/appointments/application/process-no-shows.job.ts` to import and query by `NO_SHOW_ELIGIBLE_STATUSES` from `appointment.types.ts` instead of inline string literals.

---

## Phase 6: User Story 4 - Fail Loud on Appointment Query Failures (Priority: P1)

**Goal**: Eliminate silent error absorption in `getAppointmentsList` to ensure network, auth, or database failures surface visibly to reception staff per Rule §1 (Fail Loud).

**Independent Test**: Mock or trigger an ERPNext connection failure and confirm that `getAppointmentsListAction` returns an actionable error object and logs context server-side.

- [X] T013 [US4] Update `getAppointmentsList` in `src/modules/admin/appointment-desk.ts` to rethrow caught errors with descriptive context instead of silently returning `[]` (Rule §1: Fail Loud).
- [X] T014 [US4] Update `getAppointmentsListAction` in `src/actions/admin.ts` to catch query failures, log detailed server diagnostics, and return structured Arabic error responses (`{ appointments: [], error: '...' }`).

---

## Phase 7: Polish & Verification Gate

**Purpose**: End-to-end verification and quality gate execution.

- [X] T015 Run unit tests: `pnpm test test/appointment-dynamic-config.test.ts`.
- [X] T016 Run full verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`.
- [X] T017 Validate complete scenario flow per `specs/013-dynamic-clinic-appointment-settings/quickstart.md`.

---

## Dependencies & Execution Order

### Phase Dependencies
- **Phase 1 (Setup)**: Independent - creates configuration files.
- **Phase 2 (Foundational)**: Depends on Phase 1 - establishes domain types and test suite.
- **Phase 3 (User Story 1)**: Depends on Phase 1 & 2 - refactors pagination.
- **Phase 4 (User Story 2)**: Depends on Phase 1 & 2 - refactors queue caching and jobs.
- **Phase 5 (User Story 3)**: Depends on Phase 1, 2, & 3 - aligns clinic defaults and status groups.
- **Phase 6 (User Story 4)**: Depends on Phase 3 - implements fail-loud error surfacing.
- **Phase 7 (Polish)**: Depends on all user stories being complete.

### Parallel Opportunities
- `T001` and `T002` can be created in parallel.
- `T003` and `T004` can be implemented in parallel.
- `T007` and `T008` can be implemented in parallel with `T005` and `T006`.
