# Tasks: Accurate Appointment Duration Persistence & Slot Availability

**Input**: Design documents from `/specs/058-appointment-duration-persistence/`  
**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/appointment-duration.contract.md](./contracts/appointment-duration.contract.md)

**Tests**: Included alongside every phase per Constitution Principle VII (`pnpm test` verification gate) and TDD-first workflow.

**Organization**: Tasks are grouped by user story (`US1` -> `US2` -> `US3`) so each slice is independently implementable, testable, and verifiable.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no shared-file dependencies)
- **[Story]**: User story label (`US1`, `US2`, `US3`) for traceability to `spec.md`
- Exact repository paths are included in every task description.

---

## Phase 1: Setup (Shared Configuration & Error Taxonomy)

**Purpose**: Centralize duration `Appointment Type` configuration, localized service fallback labels, and typed fail-loud persistence error classes without touching vendor schemas.

- [X] T001 [P] Add `appointmentTypes` configuration (`baseTypeFallback: 'Nutrition Consultation'`, `durationNameSeparator: ' - '`, `durationSuffix: 'm'`, `maxDurationMinutes: 480`, `preseededDurationsMinutes: [5, 10, 15, 20, 25, 30, 40, 45, 60, 90]`, `cacheKeyPrefix`, `cacheTtlSeconds`) to `src/config/appointments.ts`, and add `fallbacks.defaultServiceLabel` (`'كشف عيادة'` in `ar`, `'Clinical Consultation'` in `en`) to `src/copy/appointments.ts`
- [X] T002 [P] Add typed `AppointmentDurationPersistenceError` (capturing `{ appointmentId, expectedDuration, actualNativeDuration, actualCustomDuration, rollbackSucceeded, remediationHint }`) in `src/lib/errors.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Establish non-destructive ERPNext provisioning/verification tooling, the pure domain snapshot/duration resolver, and the duration-matched `Appointment Type` infrastructure adapter.

**⚠️ CRITICAL**: No user story tasks may begin until this phase completes.

- [X] T003 Create idempotent ERPNext setup & verification script `scripts/erpnext-finance/06-setup-appointment-duration-support.js` supporting dry-run preview (default), `--execute` provisioning of `Patient Appointment` Custom Fields (`custom_duration_minutes` `Int` after `duration`, `custom_catalog_item_id` `Data` after `billing_item`, `custom_price_snapshot` `Long Text` after `custom_catalog_item_id`) plus standard `Appointment Type` master-data presets (`Nutrition Consultation - {N}m` with `allow_booking_for: 'Practitioner'`), and read-only `--verify` exiting non-zero on missing fields or duration mismatch
- [X] T004 Register `06-setup-appointment-duration-support.js` execution step cleanly inside the master ERPNext bootstrap runner `scripts/erpnext-finance/setup-all.js`
- [X] T005 [P] Create pure domain module `src/modules/appointments/domain/appointment-duration-snapshot.ts` exporting `resolvePersistedAppointmentDuration` (`custom_duration_minutes` > positive `custom_price_snapshot.total_duration_minutes` or summed snapshot line durations > native `duration` > fail loud `ServiceConfigurationError` by default unless `allowLegacyNullFallback: true` is opted in with warning log, never mutable doctor overrides) and `resolveAppointmentServiceLabel` (localized `custom_price_snapshot.lines` joined with `' + '` > catalog lookup > `billing_item` / `appointment_type` / `APPOINTMENTS_COPY.ar.fallbacks.defaultServiceLabel`) plus shared `assertAppointmentSchemaError` in `src/lib/erpnext/appointment-schema-guard.ts` in small pure functions (`<= 20` lines, max nesting 3)
- [X] T006 [P] Create unit test suite `test/modules/appointments/appointment-duration-snapshot.test.ts` covering all precedence tiers, corrupt snapshot JSON resilience, multi-service summed durations & `' + '` localized labels, fail-loud `ServiceConfigurationError` vs explicit `allowLegacyNullFallback` warning, and strict immunity to mutable catalog changes (depends on T005)
- [X] T007 Implement `src/modules/appointments/infrastructure/appointment-type.repo.ts` exporting `buildDurationAppointmentTypeName` and `ensureDurationAppointmentType(baseAppointmentType, durationMinutes)` with `1..480` bounds validation (`ServiceConfigurationError`), Redis caching (`clinic:appointment-types:resolved:*`), base `Appointment Type` `default_duration` reuse when matching, strict mismatch failure (`ConfigurationError`), and race-safe idempotent creation on 404/409 (depends on T001)
- [X] T008 [P] Create unit test suite `test/modules/appointments/appointment-type-repo.test.ts` verifying Redis cache hit, base `'Nutrition Consultation'` reuse for 30m, creation of `'Nutrition Consultation - 15m'` / `'Nutrition Consultation - 10m'` / `'Nutrition Consultation - 25m'`, duplicate-insert conflict recovery, and fail-loud `ConfigurationError` on drifted `default_duration` (depends on T007)

**Checkpoint**: Foundation ready — ERPNext provisioning script, pure domain resolution, shared 417 schema guard, and `Appointment Type` adapter are tested and available for US1–US3.

---

## Phase 3: User Story 1 - Preserve Booked Duration & Keep Adjacent Slots Bookable (Priority: P1) 🎯 MVP

**Goal**: Ensure 15-minute, 10-minute, and multi-service (e.g., 25m/45m) bookings persist exact duration in ERPNext native `duration`/`appointment_end_datetime` AND `custom_*` fields, verify persistence on create with pre-side-effect compensatory rollback on mismatch, and report accurate booked intervals so adjacent slots (`2:00` after `1:45` 15m) remain available and bookable end-to-end.

**Independent Test**: Run targeted tests simulating booking a 15-min `new_visit` at `01:45` (zero buffer) when `'Nutrition Consultation'` defaults to `30m`: verify ERPNext receives `'Nutrition Consultation - 15m'` + `duration: 15` + `custom_duration_minutes: 15`, `getBookedIntervals` returns `01:45..02:00` (`durationMinutes: 15`), `getAvailableSlots` marks `02:00` `available` (`canAccommodate: true`), a second booking at `02:00` succeeds cleanly, `10m` at `01:45` with `10m` buffer correctly blocks `02:00` up to `02:05`, and a mocked ERPNext `30m` overwrite triggers rollback BEFORE quota/Redis/notification side effects + `AppointmentDurationPersistenceError`.

### Tests for User Story 1 (Write First — Verify Fail Before Implementation)

- [X] T009 [P] [US1] Create failing test suite `test/modules/appointments/appointment-duration-persistence.test.ts` covering: (1) 15m single-service booking sends duration-matched `Appointment Type` + `custom_*` fields and allows subsequent `02:00` booking after `01:45`, (2) 10m booking (`1st_revisit`) persists 10m with `02:00` open under 0 buffer and `02:00` blocked under 10m buffer, (3) multi-service 25m/45m booking persists summed duration and returns joined `serviceName`, (4) `totalDurationMinutes < 1` booking fails loudly with `ServiceConfigurationError` before ERPNext `POST`, and (5) ERPNext native `30m` overwrite or stripped `custom_duration_minutes` triggers compensatory `DELETE`/cancel rollback BEFORE Redis/package/notification side effects and rejects with `AppointmentDurationPersistenceError`
- [X] T010 [P] [US1] Create failing repository test suite `test/modules/appointments/appointment-repo-duration.test.ts` verifying `getBookedIntervals` & `getRangeBookedAppointments` query `custom_duration_minutes`, `custom_catalog_item_id`, `custom_price_snapshot`, prioritize `custom_duration_minutes` / `custom_price_snapshot` over stale native `duration`, allow explicit legacy pre-058 fallback, and translate ERPNext HTTP 417 `Field not permitted` via `assertAppointmentSchemaError` into actionable `ConfigurationError` referencing `scripts/erpnext-finance/06-setup-appointment-duration-support.js --execute`

### Implementation for User Story 1

- [X] T011 [US1] Update `bookAppointment` in `src/modules/appointments/application/book-appointment.action.ts` to guard `durationMinutes >= 1` (`ServiceConfigurationError`), resolve `ensureDurationAppointmentType(baseType, durationMinutes)`, post matching `appointment_type`, `duration`, `custom_duration_minutes`, `custom_catalog_item_id`, and `custom_price_snapshot`, assert persisted response `{ duration, custom_duration_minutes, custom_price_snapshot }` immediately BEFORE Redis `INCR` / package quota deduction / BullMQ side effects (with compensatory `DELETE`/cancel rollback throwing `AppointmentDurationPersistenceError`), and return resolved `{ durationMinutes, serviceName }` joining multi-service labels with `' + '` (depends on T002, T005, T007, T009)
- [X] T012 [US1] Update `getBookedIntervals` & `getRangeBookedAppointments` in `src/modules/appointments/infrastructure/appointment.repo.ts` to include `"custom_duration_minutes","custom_catalog_item_id","custom_price_snapshot"` in `fields`, resolve exact `durationMinutes` & `endMinutes` via `resolvePersistedAppointmentDuration`, and map missing-custom-field ERPNext 417 responses via `assertAppointmentSchemaError` (depends on T005, T010)

**Checkpoint**: User Story 1 (MVP) complete — 15m/10m/multi-service bookings persist end-to-end without silent 30m expansion, post-create drift fails loud with clean pre-side-effect rollback, and `2:00` after `1:45` (`15m`) is free and bookable.

---

## Phase 4: User Story 2 - Fail-Loud Duration Verification & Consistent Read Paths Across Operations (Priority: P2)

**Goal**: Align rescheduling, multi-day range views, reception directory, live clinic queue countdowns, patient quick cards, patient portal upcoming appointments & reschedule widget, doctor shift utilization telemetry, reception confirmations, and public booking confirmations so every workflow preserves and reads the authoritative persisted duration snapshot.

**Independent Test**: Verify via `test/modules/appointments/action-duration-parity.test.ts` that rescheduling an existing 15m or 25m appointment evaluates target availability against `15m`/`25m` (not `30m`), persists `'Nutrition Consultation - 15m'`/`25m` + `custom_price_snapshot` on the new record with pre-cancellation rollback guard, `getTodayAppointments` + `getPatientQuickCardDataAction` + `getPatientAppointments`/`HomePage` portal mapping honor persisted `custom_duration_minutes` without mutating historical records when doctor catalog overrides later change, and both `receptionBookAppointmentAction` and `submitPublicBookingAction` return authoritative resolved `durationMinutes`.

### Tests for User Story 2 (Write First — Verify Fail Before Implementation)

- [X] T013 [P] [US2] Create failing parity test suite `test/modules/appointments/action-duration-parity.test.ts` testing: (1) `rescheduleAppointment` preserves 15m custom duration and 25m multi-service snapshot + fails loud BEFORE cancelling source appointment on persistence mismatch, (2) `getTodayAppointments` ignores later mutable catalog override changes on historical persisted records, (3) `getPatientQuickCardDataAction` reports `custom_duration_minutes`, (4) `publicBookAppointmentAction` returns doctor-overridden `15` min instead of base `30` min, (5) `receptionBookAppointmentAction` / `receptionRescheduleAppointmentAction` return `{ durationMinutes, serviceName }`, and (6) `getPatientAppointments` + Patient Portal mapping populate authoritative `durationMinutes`, `practitionerId`, `itemId` and propagate `ConfigurationError` on 417 instead of returning `[]`

### Implementation for User Story 2

- [X] T014 [US2] Update `rescheduleAppointment` in `src/modules/appointments/application/reschedule-appointment.action.ts` to fetch `custom_duration_minutes`, `custom_catalog_item_id`, `custom_price_snapshot` on `ExistingAppointmentSchema`, compute `durationMinutes` via `resolvePersistedAppointmentDuration`, resolve duration-matched `Appointment Type` via `ensureDurationAppointmentType`, post full `duration` + `custom_*` fields, verify persisted duration BEFORE cancelling source appointment (rollback + `AppointmentDurationPersistenceError`), apply `assertAppointmentSchemaError`, and return `{ ..., durationMinutes, serviceName }` (depends on T002, T005, T007, T013)
- [X] T015 [P] [US2] Update `getTodayAppointments` in `src/modules/admin/appointment-desk.ts` to query `custom_duration_minutes`, `custom_catalog_item_id`, and `custom_price_snapshot`, remove mutable `serviceOverride?.custom_duration_minutes` masking, apply `assertAppointmentSchemaError`, and compute authoritative `duration` via `resolvePersistedAppointmentDuration` so directory, `LiveQueueBoard.tsx`, `batchComputeQueueTimings`, and `computeDoctorShiftTelemetry` reflect true persisted durations (depends on T005, T013)
- [X] T016 [P] [US2] Update `receptionBookAppointmentAction`, `receptionRescheduleAppointmentAction`, and `getPatientQuickCardDataAction` in `src/actions/admin.ts` to select `custom_duration_minutes` / `custom_catalog_item_id` / `custom_price_snapshot`, resolve duration via `resolvePersistedAppointmentDuration` (removing live `serviceOverride` masking), apply `assertAppointmentSchemaError`, and include authoritative `{ durationMinutes, serviceName }` in action return payloads (depends on T005, T011, T013, T014)
- [X] T017 [P] [US2] Update `publicBookAppointmentAction` in `src/actions/public-booking.ts` (replacing un-overridden `service?.duration_minutes || 30` with `confirmation.durationMinutes` and localized `serviceName` from `bookAppointment`) and ensure `bookAppointmentAction` / `rescheduleAppointmentAction` in `src/actions/appointments.ts` return `{ durationMinutes, serviceName }` consistently (depends on T011, T013, T014)
- [X] T017b [P] [US2] Update `AppointmentDocSchema` (`src/lib/erpnext/types.ts`), `getPatientAppointments` (`src/lib/erpnext/services.ts` — add `practitioner`, `duration`, `custom_duration_minutes`, `custom_catalog_item_id`, `custom_price_snapshot`, `billing_item`, `appointment_type` and fail loud via `assertAppointmentSchemaError` on 417/config errors), and Patient Portal mapping in `src/app/page.tsx` (`practitionerId`, `itemId`, `durationMinutes` via `resolvePersistedAppointmentDuration`) so patient self-service reschedule slots match true booked duration (depends on T005, T013)

**Checkpoint**: User Stories 1 & 2 complete — Rescheduling, directory, live queue, shift telemetry, quick card, patient portal, and booking confirmations all agree on authoritative persisted durations.

---

## Phase 5: User Story 3 - Human-Readable Service Labels in Slot Conflict Details (Priority: P3)

**Goal**: Display localized patient- and staff-friendly service names (e.g., `'كشف جديد'` or `'كشف جديد + متابعة'`) alongside exact booked duration in slot conflict popovers, range calendar items, directory rows, patient portal cards, and quick cards instead of raw internal billing codes (`new_visit`).

**Independent Test**: Verify via `test/modules/appointments/conflict-service-labels.test.ts` that single-service `new_visit` appointments render `'كشف جديد'` (via `custom_price_snapshot` or catalog `item_name` lookup), multi-service appointments render joined localized titles, and retired services absent from live catalog still render captured snapshot `service_name` cleanly without crashing.

### Tests for User Story 3 (Write First — Verify Fail Before Implementation)

- [X] T018 [P] [US3] Create failing test suite `test/modules/appointments/conflict-service-labels.test.ts` asserting friendly Arabic service titles (`new_visit` -> `'كشف جديد'`), multi-service `' + '` titles, legacy catalog-backed label resolution without snapshot, and graceful fallback when a booked service is retired from live catalog across `getBookedIntervals`, `getRangeBookedAppointments`, `getTodayAppointments`, and `getPatientAppointments`

### Implementation for User Story 3

- [X] T019 [US3] Integrate cached service catalog name lookup (`getCatalogServicesFromCache` with `getCatalogItems` fallback on cold cache) into `getBookedIntervals` & `getRangeBookedAppointments` in `src/modules/appointments/infrastructure/appointment.repo.ts`, resolving `serviceName` via `resolveAppointmentServiceLabel` (depends on T005, T012, T018)
- [X] T020 [P] [US3] Update `serviceName` computation in `getTodayAppointments` (`src/modules/admin/appointment-desk.ts`) and `getPatientQuickCardDataAction` (`src/actions/admin.ts`) using `resolveAppointmentServiceLabel` with cached catalog name lookup so labels stay uniform across directory, conflict popovers, and quick cards (depends on T005, T015, T016, T018)
- [X] T020b [P] [US3] Update Patient Portal `serviceName` resolution in `src/lib/erpnext/services.ts` / `src/app/page.tsx` using `resolveAppointmentServiceLabel` + cached catalog name lookup so upcoming portal appointment cards display localized titles (depends on T005, T017b, T018)

**Checkpoint**: All 3 user stories are independently implemented, tested, and verified.

---

## Phase 6: Polish, Provisioning & Verification Gate

**Purpose**: Provision live ERPNext non-destructively, validate quickstart instructions, and pass the mandatory verification gate cleanly.

- [X] T021 Execute `node scripts/erpnext-finance/06-setup-appointment-duration-support.js --execute` against configured `ERPNEXT_URL` and confirm `node scripts/erpnext-finance/06-setup-appointment-duration-support.js --verify` exits `0`
- [X] T022 [P] Validate [quickstart.md](./quickstart.md) verification steps (and document optional cancellation/re-creation of pre-fix `2026-11-12` legacy 30m test bookings if clean calendar re-testing on `2026-11-12` is desired)
- [ ] T023 Run full repository Verification Gate (`pnpm lint && pnpm type-check && pnpm test && pnpm build`) and resolve any errors or warnings until every check exits `0`

---

## Dependencies & Execution Order

### Phase Dependencies
- **Phase 1 (Setup: T001–T002)**: No prerequisites; T001 & T002 run in parallel immediately.
- **Phase 2 (Foundational: T003–T008)**: Depends on Phase 1 completion (`T001` feeds `T007`; `T003`/`T004`, `T005`->`T006`, `T007`->`T008` can progress in parallel tracks). Blocks all User Story implementation.
- **Phase 3 (US1 MVP: T009–T012)**: Depends on Phase 2 (`T002`, `T005`, `T007`). `T009` & `T010` tests first in parallel -> `T011` & `T012` implementation.
- **Phase 4 (US2: T013–T017b)**: Depends on Phase 2 + `T011` (for returned confirmation types). `T013` tests first -> `T014`, `T015`, `T016`, `T017`, `T017b` mostly in parallel (`T016` coordinates return fields from `T011`/`T014`).
- **Phase 5 (US3: T018–T020b)**: Depends on `T005`, `T012`, `T015`, `T016`, `T017b`. `T018` tests first -> `T019`, `T020`, `T020b` in parallel.
- **Phase 6 (Provisioning, Polish & Gate: T021–T023)**: Depends on Phases 3–5 complete. Execute `06-setup-appointment-duration-support.js --execute` BEFORE any live ERPNext queries (`T021`) -> `T022` -> `T023`.

### User Story Independence
- **US1 (P1 — MVP)**: Independently solves the core production bug (`15m`/`10m`/multi-service persistence + `02:00` slot bookability + fail-loud rollback) with zero dependency on US2 or US3.
- **US2 (P2)**: Adds parity for rescheduling, directory, queue telemetry, quick cards, and action confirmations.
- **US3 (P3)**: Adds friendly Arabic localized service names to conflict popovers and operational views cleanly atop `resolveAppointmentServiceLabel`.

### Parallel Execution Examples

```bash
# Phase 1 parallel setup:
T001 (src/config/appointments.ts) || T002 (src/lib/errors.ts)

# Phase 2 parallel foundational tracks after T001:
Track A: T003 -> T004 (scripts/erpnext-finance/06-setup-appointment-duration-support.js + setup-all.js)
Track B: T005 -> T006 (appointment-duration-snapshot.ts + unit test)
Track C: T007 -> T008 (appointment-type.repo.ts + unit test)

# Phase 3 (US1) TDD tests -> implementation:
(T009 || T010) -> (T011 || T012)

# Phase 4 (US2) parallel actions/desk updates after T013 & T011:
T014 (reschedule) || T015 (appointment-desk.ts) || T016 (admin.ts) || T017 (public-booking.ts & appointments.ts)
```

---

## Implementation Strategy

1. **MVP First**: Complete Phases 1–3 (`T001`–`T012`) to stop ERPNext `30m` overwrites immediately, unblock back-to-back `15m`/`10m` bookings (`1:45` + `2:00`), and enforce fail-loud persistence verification.
2. **Full Operational Parity**: Execute Phase 4 (`T013`–`T017`) so rescheduling, queues, telemetry, quick card, and online booking confirmations never drift back to `30m`.
3. **Conflict Clarity**: Complete Phase 5 (`T018`–`T020`) so receptionists see `'كشف جديد'` instead of raw `new_visit`.
4. **Provision & Gate**: Execute Phase 6 (`T021`–`T023`) to provision live ERPNext (`custom_*` fields + `Appointment Type` variants) and pass the full Verification Gate (`pnpm lint && pnpm type-check && pnpm test && pnpm build`).
