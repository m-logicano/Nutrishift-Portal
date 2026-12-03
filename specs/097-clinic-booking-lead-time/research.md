# Phase 0 Research: Clinic-Configurable Booking Lead Time Settings

**Feature**: `097-clinic-booking-lead-time` | **Date**: 2026-11-29

## Research Decisions

### 1. Canonical Persistence Store for Clinic Lead Times
- **Decision**: Store `leadTimeMinutesByChannel` inside `ClinicDefaults.bookingPolicies` (`src/modules/admin/clinic-settings.types.ts`), which persists to the ERPNext `Note` titled `nutrishift_clinic_defaults` and caches in Redis under `clinic:defaults` (1-hour TTL, updated immediately on save via `updateClinicDefaults`).
- **Rationale**:
  - `getAvailableSlots()` (`src/modules/appointments/application/get-available-slots.action.ts`) already fetches `defaults = await getClinicDefaults()` on every call, so reading `defaults.bookingPolicies.leadTimeMinutesByChannel[input.bookingChannel]` adds zero additional Redis/ERPNext network round-trips.
  - `/admin/settings/booking-policies` (`BookingPoliciesForm.tsx` + `updateBookingPoliciesAction`) already manages `BookingPolicies` (durations, slot intervals, cancellation/rescheduling cutoffs, slot hold timeouts, and online auto-confirmation).
  - Satisfies Constitution Principle IV (Non-Destructive External Integration) — no ERPNext schema modifications or MariaDB migrations required.
- **Alternatives Considered**:
  - Creating a new MariaDB `clinic_booking_policies` table: Rejected because `ClinicDefaults` is already the single authoritative clinic settings store and adding a second store would split booking policies across two databases and add an extra query to `getAvailableSlots()`.
  - Using environment variables only: Rejected because clinic admins need runtime self-service configuration per clinic without redeploying.

### 2. Schema Evolution & Legacy Hydration
- **Decision**: Define `BookingLeadTimeByChannelSchema` in `src/modules/admin/clinic-settings.types.ts` with integer bounds (`min: 0`, `max: 1440` sourced from `APPOINTMENTS_CONFIG.leadTimeBounds`) and channel defaults sourced from `APPOINTMENTS_CONFIG.leadTimeMinutesByChannel` (`staff: 0`, `patient_portal: 30`, `public: 30`), attached to `BookingPoliciesSchema` with `.default(() => BookingLeadTimeByChannelSchema.parse({}))`.
- **Rationale**:
  - Legacy `nutrishift_clinic_defaults` JSON documents in ERPNext/Redis that lack `leadTimeMinutesByChannel` will parse cleanly through `ClinicDefaultsSchema.parse()` and hydrate the safe defaults (`{ staff: 0, patient_portal: 30, public: 30 }`) without throwing or requiring a manual backfill script.
  - Bounds `0–1440` (0 minutes up to 24 hours) support same-day walk-in (`0`) as well as strict advance-notice policies (e.g., `60`, `120`, `720`, `1440`).
- **Alternatives Considered**:
  - Nullable optional `leadTimeMinutesByChannel?: ...` without Zod defaults: Rejected because consumers would need defensive `??` fallbacks everywhere, violating Constitution Principle I & VI.

### 3. Partial Update Safety in `updateBookingPoliciesAction`
- **Decision**: Deep-merge `leadTimeMinutesByChannel` when updating `bookingPolicies` in `src/actions/admin.ts` (`updateBookingPoliciesAction`), and validate through `ClinicDefaultsSchema` inside `updateClinicDefaults()`.
- **Rationale**:
  - Calling `updateBookingPoliciesAction({ cancellationCutoffHours: 24 })` without `leadTimeMinutesByChannel` preserves existing channel lead times.
  - Providing a partial `leadTimeMinutesByChannel` (e.g., `{ staff: 5 }`) preserves `patient_portal` and `public`.
  - Invalid values (`< 0`, `> 1440`, floats, `NaN`) are rejected loudly by `ClinicDefaultsSchema.parse` before writing to ERPNext or Redis.
- **Alternatives Considered**:
  - Shallow spread `{ ...current.bookingPolicies, ...policies }`: Safe when `policies` omits `leadTimeMinutesByChannel`, but unsafe if a caller sends a partial `leadTimeMinutesByChannel` object. Deep-merging avoids accidental overwrite.

### 4. Cache & Route Revalidation Scope
- **Decision**: Keep `updateClinicDefaults()`'s immediate Redis `clinic:defaults` overwrite + `revalidateTag('clinic-defaults', { expire: 0 })`, and expand `updateBookingPoliciesAction()` `revalidatePath` calls to include `/admin/settings/booking-policies`, `/admin/appointments`, `/appointments`, and `/book`.
- **Rationale**:
  - `getAvailableSlots()` calls `getClinicDefaults()`, which reads Redis `clinic:defaults` first (<1ms). Because `updateClinicDefaults()` writes the updated JSON straight to Redis, all 3 channels (`staff`, `patient_portal`, `public`) reflect new lead times on the very next slot query.
  - Revalidating `/appointments` and `/book` ensures any RSC-rendered page shell metadata or defaults on portal/public booking routes stay fresh.

### 5. UI Placement & Copy Localization
- **Decision**: Add a dedicated 3-column channel lead-time section inside `BookingPoliciesForm` (`src/components/admin/settings/BookingPoliciesForm.tsx`) using centralized labels and descriptions in `SETTINGS_COPY.bookingPolicies` (`src/copy/settings.ts`), and initialize form state safely via `BookingPoliciesSchema.parse(initialDefaults.bookingPolicies ?? {})`.
- **Rationale**:
  - Keeps all clinic booking cutoffs and lead-time policies in one cohesive page (`/admin/settings/booking-policies`).
  - Eliminates the inline fallback literal in `BookingPoliciesForm.tsx` lines 32–45 so defaults never drift from `BookingPoliciesSchema`.
