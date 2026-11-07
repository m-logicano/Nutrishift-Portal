---
description: "Task list for doctor service customization & appointment booking integration"
---

# Tasks: Doctor Service Customization & Appointment Booking Integration

**Input**: Design documents from `/specs/029-doctor-service-customization-booking-integration/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/booking-customization.contract.ts`, `quickstart.md`  

---

## Phase 1: Setup & Shared Contracts

**Purpose**: Core contract definitions and centralized copy dictionary updates.

- [X] T001 Create contract definitions in `src/modules/catalog/domain/contracts/booking-customization.contract.ts` quoting `EffectiveCatalogItemSchema` and `EffectiveCatalogItem` type.
- [X] T002 [P] Add doctor customization badges and copy keys to `src/copy/appointments.ts` (`doctorOverrideBadge: 'تخصيص الطبيب'`, `customRateBadge: 'سعر مخصص'`, `customDurationBadge: 'مدة مخصصة'`).

---

## Phase 2: Foundational (Domain Resolver & Unit Tests)

**Purpose**: Canonical resolver for practitioner ID matching, item filtering, and rate/duration overrides.

**⚠️ CRITICAL**: Must pass unit tests before UI integration.

- [X] T003 [P] Create unit test suite `test/modules/catalog/practitioner-customization-resolver.test.ts` testing `resolveDoctorCustomization` (exact match, case insensitivity, `dr-` prefix stripping) and `resolveEffectiveCatalogItems` (filtering by `allowed_service_ids`, `is_available: false`, rate and duration overrides).
- [X] T004 Implement `resolveDoctorCustomization` and `resolveEffectiveCatalogItems` in `src/modules/catalog/domain/practitioner-customization-resolver.ts` and verify `test/modules/catalog/practitioner-customization-resolver.test.ts` passes.

---

## Phase 3: User Story 1 - Reception Booking Form Customization (Priority: P1) 🎯 MVP

**Goal**: `QuickBookingForm` displays only allowed services for the selected doctor, renders custom duration and rate on cards with an override badge, calculates `totalDurationMinutes` and `totalGrossFee` using effective values, and auto-resets service selection on doctor change.

**Independent Test**: Select "د. محمود مصطفى" (configured with `allowed_service_ids: ["new_visit"]` and 15 min duration); verify only `new_visit` is shown, the card displays 15 minutes and the override badge, and `totalDurationMinutes` calculates 15 minutes.

- [X] T005 [P] [US1] Create integration test `test/components/admin/quick-booking-doctor-customization.test.tsx` verifying `QuickBookingForm` filters services according to `defaults.practitionerCustomizations` and updates `totalDurationMinutes` and `totalGrossFee` on doctor selection.
- [X] T006 [US1] Refactor `src/components/admin/QuickBookingForm.tsx` to read `defaults.practitionerCustomizations` via `resolveDoctorCustomization`, compute `effectiveCatalogItems` using `resolveEffectiveCatalogItems`, filter visible services, display custom rates/durations with doctor override badges on service cards, calculate `totalDurationMinutes` and `totalGrossFee` using effective values, and auto-reset `selectedCatalogItemId` when switching doctors if the previous service is no longer allowed.

**Checkpoint**: User Story 1 is fully functional and testable independently in reception booking.

---

## Phase 4: User Story 2 - Quick Appointment Dialog Customization (Priority: P1)

**Goal**: `QuickAppointmentDialog` (modal from Directory tab) respects doctor customizations, filters services, and displays custom durations/rates.

**Independent Test**: Open `QuickAppointmentDialog` with Dr. Mahmoud; verify only allowed services appear and duration/rate reflect overrides.

- [X] T007 [US2] Update `src/components/admin/QuickAppointmentDialog.tsx` to read `defaults.practitionerCustomizations` via `resolveDoctorCustomization`, filter catalog items using `resolveEffectiveCatalogItems`, display effective rates/durations on service cards, and pass effective duration to slot generation.

**Checkpoint**: User Stories 1 AND 2 both work independently across reception desk screens.

---

## Phase 5: User Story 3 - Slot Generator Server Action Resolution (Priority: P1)

**Goal**: `getAvailableSlots` in `get-available-slots.action.ts` accurately resolves doctor custom duration and buffer minutes from `getDoctorCustomizationsFromCache()` with normalized practitioner ID matching.

**Independent Test**: Call `getAvailableSlotsAction` with `practitionerId: "Mahmoud Mostafa"` (or `"dr-mahmoud-mostafa"`) and `catalogItemId: "new_visit"`; verify returned slots are based on 15 minutes instead of base 30 minutes.

- [X] T008 [P] [US3] Create test `test/modules/appointments/get-available-slots-customization.test.ts` asserting `getAvailableSlots` uses custom duration and buffer time for normalized doctor IDs.
- [X] T009 [US3] Update `src/modules/appointments/application/get-available-slots.action.ts` to replace the failing `getPractitionerOverrides` call with `resolveDoctorCustomization` reading from `getDoctorCustomizationsFromCache()`, applying `custom_duration_minutes` directly to `durationMinutes`.

**Checkpoint**: Server-side slot generation accurately reflects doctor overrides.

---

## Phase 6: User Story 4 - Booking Snapshot & Ledger Consistency (Priority: P1)

**Goal**: `bookAppointment` ensures immutable `MultiServicePriceSnapshot` captures doctor overrides with resilient practitioner ID resolution and persists the correct `custom_duration_minutes` and `custom_price_snapshot` in ERPNext.

**Independent Test**: Book an appointment through `receptionBookAppointmentAction` with Dr. Mahmoud; verify the created appointment has `custom_duration_minutes = 15` and snapshot reflects custom rate.

- [X] T010 [US4] Update `src/modules/appointments/application/book-appointment.action.ts` to use `resolveDoctorCustomization` for practitioner lookup and resolve service overrides checking both `line.service_id`, `service.id`, and `service.item_code`.
- [X] T011 [P] [US4] Update `src/modules/appointments/domain/duration-resolver.ts` to check overrides by both `service.id` and `service.item_code`.

**Checkpoint**: Complete end-to-end integration from UI booking to server price snapshot.

---

## Phase 7: Polish & Verification

**Purpose**: Cross-cutting updates and full quality gate.

- [X] T012 [P] Update portal `src/components/portal/AppointmentBookingModal.tsx` to safely resolve doctor customizations when a doctor is selected.
- [X] T013 Run verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build` ensuring zero errors and zero warnings.

---

## Dependencies & Execution Order

### Phase Dependencies
- **Setup (Phase 1)**: Can start immediately.
- **Foundational (Phase 2)**: Depends on Setup (Phase 1) - BLOCKS all User Stories.
- **User Story 1 (Phase 3)**: Depends on Phase 2. MVP milestone.
- **User Story 2 (Phase 4)**: Depends on Phase 2. Can run parallel to or following US1.
- **User Story 3 (Phase 5)**: Depends on Phase 2.
- **User Story 4 (Phase 6)**: Depends on Phase 5.
- **Polish & Verification (Phase 7)**: Depends on all user stories completed.

### Parallel Opportunities
- T001, T002 can run in parallel.
- T003 (unit tests) and T008 (action tests) can be drafted in parallel.
- T007 (QuickAppointmentDialog) and T006 (QuickBookingForm) share identical resolver patterns and can be implemented in parallel.
- T011 (duration-resolver) and T010 (book-appointment.action) can run in parallel.
