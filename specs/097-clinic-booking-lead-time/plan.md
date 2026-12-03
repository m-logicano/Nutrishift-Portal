# Implementation Plan: Clinic-Configurable Booking Lead Time Settings

**Branch**: `097-clinic-booking-lead-time` | **Date**: 2026-11-29 | **Spec**: [specs/097-clinic-booking-lead-time/spec.md](spec.md)

**Input**: Feature specification from `specs/097-clinic-booking-lead-time/spec.md`

## Summary

Move per-channel booking lead times (`staff`, `patient_portal`, `public`) from static code-only constants into persisted clinic configuration (`ClinicDefaults.bookingPolicies.leadTimeMinutesByChannel`) stored in ERPNext (`Note: nutrishift_clinic_defaults`) and cached in Redis (`clinic:defaults`). Keep `src/config/appointments.ts` as the single source of truth for channel keys (`BOOKING_CHANNELS`), schema defaults (`0`, `30`, `30`), and bounds (`0–1440` min), resolve channel lead times dynamically in `getAvailableSlots()` from `getClinicDefaults()`, and expose admin controls in `/admin/settings/booking-policies` (`BookingPoliciesForm`).

## Technical Context

**Language/Version**: TypeScript 5.x (`strict: true`), Next.js 16 (App Router), React 19
**Primary Dependencies**: Zod (runtime schema validation), `next/cache` (`revalidatePath`, `revalidateTag`), `lucide-react`
**Storage**: ERPNext `Note` (`nutrishift_clinic_defaults`) + Redis cache (`clinic:defaults`, 3600s TTL refreshed on write)
**Testing**: Vitest (`pnpm vitest run`, `pnpm test`)
**Target Platform**: Node.js / Next.js Server Actions + React Client Settings Form
**Project Type**: Next.js full-stack web application
**Performance Goals**: Zero additional DB/Redis round-trips in `getAvailableSlots()` (reuses existing `getClinicDefaults()` call)
**Constraints**: Non-destructive ERPNext storage (no DocType/MariaDB schema changes), zero inline magic numbers or strings (Constitution II), fail-loud Zod validation (Constitution I & VI), functions ≤ 20 lines (Clean Code)
**Scale/Scope**: 1 clinic configuration schema extension, 1 slot application service update, 1 server action update, 1 admin settings form card section, 1 centralized copy block, 2 test suites

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I. Fail Loud (Never Silent Fallbacks)**: PASS — Invalid lead-time inputs (`< 0`, `> 1440`, non-integer) fail Zod validation loudly in `BookingLeadTimeByChannelSchema` and `updateBookingPoliciesAction` without silent clamping. Legacy `ClinicDefaults` JSON lacking `leadTimeMinutesByChannel` is explicitly hydrated via schema `.default(...)`.
- **II. No Hardcoded Values (Centralized Configuration & Copy)**: PASS — Channel keys (`BOOKING_CHANNELS`), default minutes (`0`, `30`, `30`), and bounds (`0`, `1440`) live in `src/config/appointments.ts`. All UI labels, descriptions, and validation copy live in `src/copy/settings.ts`.
- **III. Plan Before Act**: PASS — Full `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`, and `quickstart.md` produced prior to implementation edits.
- **IV. Non-Destructive External Integration**: PASS — Uses existing `nutrishift_clinic_defaults` ERPNext `Note` JSON storage; no vendor core DocType mutations.
- **V. SOLID Architecture & View-Component Separation**: PASS — Validation/schema resides in `clinic-settings.types.ts`, persistence in `clinic-settings.ts`, slot resolution in `get-available-slots.action.ts`, and reusable settings UI in `src/components/admin/settings/BookingPoliciesForm.tsx`.
- **VI. Strict Type Safety & Boundary Validation**: PASS — `BookingChannel` derived from `as const` tuple, `satisfies Record<BookingChannel, number>`, Zod validation on `updateBookingPoliciesAction` and `getClinicDefaults()`.
- **VII. Test-Driven Verification & Quality Gate**: PASS — Covers `BookingPoliciesSchema`, `updateBookingPoliciesAction` merge/validation, and `getAvailableSlots` channel overrides before running `pnpm lint && pnpm type-check && pnpm test && pnpm build`.

*Post-Phase 1 Re-Check*: All design artifacts (`research.md`, `data-model.md`, `contracts/booking-policies-lead-time.contract.ts`, `quickstart.md`) satisfy Principles I–VII with zero violations.

## Project Structure

### Documentation (this feature)

```text
specs/097-clinic-booking-lead-time/
├── plan.md                                         # This file
├── research.md                                     # Phase 0 architecture decisions
├── data-model.md                                   # Phase 1 schema & persistence flow
├── quickstart.md                                   # Phase 1 validation guide
└── contracts/
    └── booking-policies-lead-time.contract.ts      # Phase 1 TypeScript contracts
```

### Source Code (repository root)

```text
src/
├── config/
│   └── appointments.ts                             # BOOKING_CHANNELS, leadTimeBounds, leadTimeMinutesByChannel defaults
├── modules/
│   ├── admin/
│   │   ├── clinic-settings.types.ts                # BookingLeadTimeByChannelSchema inside BookingPoliciesSchema
│   │   └── clinic-settings.ts                      # Existing getClinicDefaults() / updateClinicDefaults()
│   └── appointments/
│       └── application/
│           ├── get-available-slots.action.ts       # Resolve leadTimeMinutes from defaults.bookingPolicies
│           └── __tests__/
│               └── get-available-slots-lead-time.test.ts
├── actions/
│   └── admin.ts                                    # updateBookingPoliciesAction() Zod parse + nested merge + path revalidation
├── copy/
│   └── settings.ts                                 # SETTINGS_COPY.bookingPolicies channel lead-time labels/descriptions
└── components/
    └── admin/
        └── settings/
            └── BookingPoliciesForm.tsx             # 3-channel lead-time inputs & schema-backed initial state

test/
└── admin-settings-reorg.test.ts                    # BookingPoliciesSchema leadTimeMinutesByChannel assertions
```

**Structure Decision**: Extends existing Feature 030 `ClinicDefaults.bookingPolicies` domain schema, `/admin/settings/booking-policies` UI, and Feature 097 slot lead-time resolution without introducing new tables, routes, or redundant fetches.

## Complexity Tracking

> No Constitution violations; table intentionally empty.

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| — | — | — |
