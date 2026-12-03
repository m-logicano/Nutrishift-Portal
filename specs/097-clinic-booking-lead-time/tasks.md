# Tasks: Clinic-Configurable Booking Lead Time Settings

**Input**: Design documents from `/specs/097-clinic-booking-lead-time/`
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/booking-policies-lead-time.contract.ts`, `quickstart.md`

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., `US1`, `US2`)
- Exact file paths included in every description

---

## Phase 1: Setup & Centralized Bounds

**Purpose**: Ensure centralized config bounds exist before extending `BookingPoliciesSchema`.

- [X] T001 Add `leadTimeBounds: { minMinutes: 0, maxMinutes: 1440 }` alongside `BOOKING_CHANNELS` and `leadTimeMinutesByChannel` defaults (`staff: 0`, `patient_portal: 30`, `public: 30`) in `src/config/appointments.ts`

---

## Phase 2: Foundational (Schema & Legacy Hydration)

**Purpose**: Extend `BookingPoliciesSchema` so all server actions, cache hydration, and UI forms share the exact typed schema.

**⚠️ CRITICAL**: Must complete before US1 and US2 implementation tasks.

- [X] T002 Add `BookingLeadTimeByChannelSchema` (`staff`, `patient_portal`, `public`: integer `0..1440` defaulting from `APPOINTMENTS_CONFIG.leadTimeMinutesByChannel`) and attach `leadTimeMinutesByChannel` with schema default to `BookingPoliciesSchema` in `src/modules/admin/clinic-settings.types.ts`

**Checkpoint**: `ClinicDefaultsSchema.parse({})` and legacy JSON without `leadTimeMinutesByChannel` hydrate `{ staff: 0, patient_portal: 30, public: 30 }`.

---

## Phase 3: User Story 1 - Dynamic Clinic Lead Time Resolution During Slot Generation (Priority: P1) 🎯 MVP

**Goal**: Resolve slot generation lead time per booking channel dynamically from persisted `ClinicDefaults.bookingPolicies.leadTimeMinutesByChannel`.

**Independent Test**: Run `pnpm vitest run src/modules/appointments/application/__tests__/get-available-slots-lead-time.test.ts` verifying `getAvailableSlots` uses clinic DB overrides for `staff`, `patient_portal`, and `public`.

### Tests for User Story 1

- [X] T003 [P] [US1] Extend `src/modules/appointments/application/__tests__/get-available-slots-lead-time.test.ts` to test dynamic `ClinicDefaults.bookingPolicies.leadTimeMinutesByChannel` overrides for `staff`, `patient_portal`, and `public` (and verify `23:15`/`23:30` behavior at `23:05` under both default `0` and overridden values)

### Implementation for User Story 1

- [X] T004 [US1] Update `getAvailableSlots` in `src/modules/appointments/application/get-available-slots.action.ts` to resolve `leadTimeMinutes` from `defaults.bookingPolicies.leadTimeMinutesByChannel[input.bookingChannel]` instead of the static config constant

**Checkpoint**: User Story 1 works independently — slot generation dynamically reflects `ClinicDefaults.bookingPolicies.leadTimeMinutesByChannel`.

---

## Phase 4: User Story 2 - Admin Management of Per-Channel Lead Times in Booking Policies UI (Priority: P1)

**Goal**: Allow clinic admins to configure, validate, and save per-channel lead times from `/admin/settings/booking-policies`, updating Redis and revalidating booking routes immediately.

**Independent Test**: Run `pnpm vitest run test/admin-settings-reorg.test.ts` (and `BookingPoliciesForm` / `updateBookingPoliciesAction` checks) confirming Zod validation, nested merge preservation, and UI rendering.

### Tests for User Story 2

- [X] T005 [P] [US2] Extend `test/admin-settings-reorg.test.ts` to validate `BookingPoliciesSchema.leadTimeMinutesByChannel` defaults, bounds (`0..1440` integer rejection for `-1`, `1441`, `1.5`), legacy hydration, and `updateBookingPoliciesAction` nested merge/revalidation behavior

### Implementation for User Story 2

- [X] T006 [P] [US2] Add localized labels and helper descriptions for `staff`, `patient_portal`, and `public` lead times under `SETTINGS_COPY.bookingPolicies` in `src/copy/settings.ts`
- [X] T007 [P] [US2] Update `updateBookingPoliciesAction` in `src/actions/admin.ts` to merge `leadTimeMinutesByChannel` safely with existing `current.bookingPolicies.leadTimeMinutesByChannel`, validate via `BookingPoliciesSchema` / `updateClinicDefaults`, and revalidate `/admin/settings/booking-policies`, `/admin/appointments`, `/appointments`, and `/book`
- [X] T008 [US2] Update `BookingPoliciesForm` in `src/components/admin/settings/BookingPoliciesForm.tsx` to initialize state safely via `BookingPoliciesSchema.parse(initialDefaults.bookingPolicies ?? {})` and render the 3 numeric channel lead-time inputs (`staff`, `patient_portal`, `public`) using `APPOINTMENTS_CONFIG.leadTimeBounds` and `SETTINGS_COPY.bookingPolicies` (depends on T006, T007)

**Checkpoint**: User Stories 1 and 2 work together end-to-end from `/admin/settings/booking-policies` through Redis/ERPNext to `/admin/appointments`, `/appointments`, and `/book`.

---

## Phase 5: Polish & Verification Gate

**Purpose**: Final cross-cutting validation against quickstart scenarios and Constitution Principle VII.

- [X] T009 [P] Verify `.gitignore` and ESLint configuration cover artifacts cleanly and confirm zero unused symbols in `specs/097-clinic-booking-lead-time/contracts/booking-policies-lead-time.contract.ts`
- [X] T010 Run targeted feature suites (`pnpm vitest run src/modules/appointments/application/__tests__/get-available-slots-lead-time.test.ts test/admin-settings-reorg.test.ts`), `pnpm lint`, `pnpm type-check`, `pnpm test`, and `pnpm build`

---

## Dependencies & Execution Order

- **Phase 1 (`T001`)** → **Phase 2 (`T002`)** → **Phase 3 (`T003`, `T004`)** & **Phase 4 (`T005`, `T006`, `T007`, `T008`)** can run in parallel after Phase 2 → **Phase 5 (`T009`, `T010`)**.
- **Parallel Opportunities**:
  - `T003` and `T005` (test files) can be authored in parallel.
  - `T006` (`src/copy/settings.ts`) and `T007` (`src/actions/admin.ts`) can run in parallel before `T008` (`BookingPoliciesForm.tsx`).

## Implementation Strategy

- **MVP First**: Complete `T001` → `T002` → `T003`–`T004` to make `getAvailableSlots` respect clinic DB settings immediately.
- **Full Feature**: Complete `T005`–`T008` so admins can configure those values directly from `/admin/settings/booking-policies`, followed by `T009`–`T010` verification.
