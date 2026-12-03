# Feature Specification: Clinic-Configurable Booking Lead Time Settings

**Feature Branch**: `097-clinic-booking-lead-time`

**Created**: 2026-11-29

**Status**: Draft

**Input**: User description: "Move context-aware booking lead time minutes (staff, patient_portal, public) into clinic-level configurable database settings (ClinicDefaults / BookingPolicies) managed via Admin Booking Policies settings instead of static code-only config."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Dynamic Clinic Lead Time Resolution During Slot Generation (Priority: P1)

When generating available same-day appointment slots for a practitioner, the clinic slot engine resolves the minimum advance notice (`leadTimeMinutes`) from the clinic's persisted database settings (`ClinicDefaults.bookingPolicies.leadTimeMinutesByChannel`) for the active booking channel (`staff`, `patient_portal`, or `public`), falling back to centralized schema defaults (`0`, `30`, `30`) only when not yet overridden in storage.

**Why this priority**: Reception desk walk-in bookings (`staff`) and self-service bookings (`patient_portal`, `public`) depend on clinic-specific operational policy rather than hardcoded code constants that require deployments to change.

**Independent Test**: Mock `getClinicDefaults()` returning custom `bookingPolicies.leadTimeMinutesByChannel` values (e.g., `{ staff: 5, patient_portal: 45, public: 60 }`), invoke `getAvailableSlots()` for each channel on today's date at `23:05`, and verify each channel filters slots using the persisted clinic value rather than static constants.

**Acceptance Scenarios**:

1. **Given** clinic defaults specify `leadTimeMinutesByChannel.staff = 0` and current clinic time is `23:05` with a shift ending at `23:59`, **When** a staff member fetches 15-minute slots, **Then** `23:15` and `23:30` are returned as available.
2. **Given** clinic defaults specify `leadTimeMinutesByChannel.staff = 15`, **When** a staff member fetches 15-minute slots at `23:05`, **Then** `23:15` (only 10 minutes away) is excluded and `23:30` is returned.
3. **Given** clinic defaults specify `leadTimeMinutesByChannel.patient_portal = 45` and `public = 60`, **When** patients or public visitors fetch same-day slots, **Then** slots within 45 minutes (portal) or 60 minutes (public) of current clinic time are excluded.
4. **Given** an existing `nutrishift_clinic_defaults` record in ERPNext/Redis predates this field, **When** `getClinicDefaults()` parses it, **Then** `bookingPolicies.leadTimeMinutesByChannel` hydrates cleanly to `{ staff: 0, patient_portal: 30, public: 30 }`.

---

### User Story 2 - Admin Management of Per-Channel Lead Times in Booking Policies UI (Priority: P1)

As a clinic administrator on `/admin/settings/booking-policies`, I can view, edit, validate, and save the minimum booking lead time (in minutes) independently for Staff/Reception (`staff`), Patient Portal (`patient_portal`), and Public Self-Booking (`public`), with immediate Redis cache refresh and path revalidation across booking surfaces.

**Why this priority**: Clinic managers need self-service control over lead-time policies without developer intervention.

**Independent Test**: Render `BookingPoliciesForm` with initial defaults, update the three channel lead-time inputs, submit via `updateBookingPoliciesAction`, and verify Zod bounds validation (`0–1440`), ERPNext Note persistence, Redis `clinic:defaults` refresh, and cache/path revalidation.

**Acceptance Scenarios**:

1. **Given** an admin opens `/admin/settings/booking-policies`, **When** the page loads, **Then** the form displays three labeled numeric fields for Staff (`0` default), Patient Portal (`30` default), and Public (`30` default) lead times in minutes.
2. **Given** the admin sets `public = 60`, `patient_portal = 45`, and `staff = 0` and clicks Save, **When** `updateBookingPoliciesAction` executes, **Then** `ClinicDefaults.bookingPolicies.leadTimeMinutesByChannel` is persisted in ERPNext, Redis `clinic:defaults` is updated, and `/admin/settings/booking-policies`, `/admin/appointments`, `/appointments`, and `/book` are revalidated.
3. **Given** an invalid negative or out-of-range value (`< 0` or `> 1440` or non-integer), **When** saving is attempted, **Then** validation fails loudly and rejects persistence without silent fallback.

---

### Edge Cases

- **Future dates (`appointmentDate !== getClinicToday()`)**: Lead time filtering applies only when `nowMinutes !== undefined` (same-day / today); future dates are unaffected regardless of channel lead time.
- **Partial `updateBookingPoliciesAction` payload**: Updating unrelated `BookingPolicies` fields (e.g., `cancellationCutoffHours`) must preserve existing `leadTimeMinutesByChannel` values without resetting them to defaults.
- **Missing `leadTimeMinutesByChannel` in legacy `ClinicDefaults` JSON**: `ClinicDefaultsSchema.parse()` / `BookingPoliciesSchema.parse()` hydrates default channel values (`staff: 0`, `patient_portal: 30`, `public: 30`) so existing clinic deployments continue working seamlessly.
- **Cache consistency**: Saving via `updateBookingPoliciesAction` refreshes Redis (`clinic:defaults`) immediately so subsequent `getAvailableSlots()` calls reflect the new values without waiting for the 1-hour Redis TTL.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `src/config/appointments.ts` MUST remain the single source of truth for `BOOKING_CHANNELS` (`['staff', 'patient_portal', 'public']`), default per-channel lead times (`0`, `30`, `30`), and min/max validation bounds (`0` to `1440` minutes).
- **FR-002**: `BookingPoliciesSchema` in `src/modules/admin/clinic-settings.types.ts` MUST include a validated `leadTimeMinutesByChannel` object mapping every `BookingChannel` to an integer within configured bounds (`0–1440`), defaulting from `APPOINTMENTS_CONFIG.leadTimeMinutesByChannel`.
- **FR-003**: `getAvailableSlots()` in `src/modules/appointments/application/get-available-slots.action.ts` MUST resolve `leadTimeMinutes` from `defaults.bookingPolicies.leadTimeMinutesByChannel[input.bookingChannel]`.
- **FR-004**: `updateBookingPoliciesAction()` in `src/actions/admin.ts` MUST safely merge nested `leadTimeMinutesByChannel` updates, validate via `ClinicDefaultsSchema` inside `updateClinicDefaults()`, persist to ERPNext & Redis, and revalidate `/admin/settings/booking-policies`, `/admin/appointments`, `/appointments`, and `/book`.
- **FR-005**: `BookingPoliciesForm` (`src/components/admin/settings/BookingPoliciesForm.tsx`) MUST render configurable numeric inputs for all three channels using centralized labels and descriptions in `src/copy/settings.ts` (zero inline hardcoded copy).
- **FR-006**: `BookingPoliciesForm` MUST handle legacy/partial `initialDefaults.bookingPolicies` safely via schema parsing (`BookingPoliciesSchema.parse(...)`) rather than duplicating fallback object literals.

### Key Entities *(include if feature involves data)*

- **BookingChannel**: Discriminated union `'staff' | 'patient_portal' | 'public'` derived from `BOOKING_CHANNELS` in `src/config/appointments.ts`.
- **BookingLeadTimeByChannel**: Persisted integer-minute map `{ staff, patient_portal, public }` (`0–1440`) nested inside `ClinicDefaults.bookingPolicies` (`nutrishift_clinic_defaults` ERPNext Note & Redis `clinic:defaults`).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Changing any channel lead time in `/admin/settings/booking-policies` immediately changes same-day slot availability for that channel without code changes or redeployment.
- **SC-002**: All unit tests for `BookingPoliciesSchema`, `updateBookingPoliciesAction`, and `getAvailableSlots` channel resolution pass with 100% coverage of channel overrides and legacy hydration.
- **SC-003**: `pnpm lint`, `pnpm type-check`, targeted tests, and `pnpm build` pass with zero errors.

## Assumptions

- Existing `ClinicDefaults` storage (`ERPNext Note` titled `nutrishift_clinic_defaults` + `Redis` key `clinic:defaults`) is the canonical clinic configuration store; no new MariaDB table or ERPNext DocType is needed.
- Only admin users (`requireStaff('admin')`, guarded by `admin:settings:general` on `/admin/settings/booking-policies`) can modify `BookingPolicies`.
- Slot grid end-of-day boundary (`23:59` vs `24:00`) remains outside this feature's scope unless separately requested.
