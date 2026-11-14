# Implementation Plan: Accurate Appointment Duration Persistence & Slot Availability

**Branch**: `058-appointment-duration-persistence` | **Date**: 2026-11-12 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/058-appointment-duration-persistence/spec.md`

---

## Summary

Bookings using custom, doctor-overridden, or multi-service durations (such as `15m` `new_visit` or `10m` `1st_revisit`) currently compute duration accurately inside the portal, then silently lose it inside ERPNext because:
1. `Patient Appointment.duration` has `fetch_from: "appointment_type.default_duration"` (`fetch_if_empty: 0`), overwriting `15`/`10` back to `30` from `"Nutrition Consultation"` and computing `appointment_end_datetime` as `+30` min (which also blocks adjacent `02:00` bookings via room `overlap_appointments: 0`).
2. `custom_duration_minutes`, `custom_catalog_item_id`, and `custom_price_snapshot` were never created as `Custom Field`s on live ERPNext `Patient Appointment`, so ERPNext silently strips them on insert.
3. Read, reschedule, queue, range-status, and confirmation paths diverge — reading raw native `duration` (`30`), showing raw `billing_item` (`new_visit`), copying `30` during reschedules, ignoring overrides in `public-booking.ts`, or masking ERPNext corruption in `appointment-desk.ts` via mutable live catalog overrides.

The technical approach (detailed in [research.md](./research.md)) pairs **standard duration-scoped `Appointment Type` master data** (`"Nutrition Consultation - 15m"` etc., dynamically ensured via `appointment-type.repo.ts` and pre-seeded via setup scripts) with **non-destructive `custom_*` extension fields** (`custom_duration_minutes`, `custom_catalog_item_id`, `custom_price_snapshot`), **fail-loud post-create verification with compensatory rollback**, and a **single pure domain resolver (`appointment-duration-snapshot.ts`)** consumed uniformly across all slot availability, range status, directory, reschedule, queue timing, telemetry, quick card, and confirmation paths.

---

## Technical Context

**Language/Version**: TypeScript 5.x (strict mode) on Node.js / Next.js 16.4.3 App Router  
**Primary Dependencies**: Next.js 16, React 19, Zod 4.x, ioredis 6.x, BullMQ 6.5.0, ERPNext Healthcare REST API  
**Storage**: ERPNext MariaDB (`Patient Appointment`, `Appointment Type`, `Custom Field` via HTTP API) + Redis (`slot-hold`, catalog cache, appointment-type resolution cache, audit logs)  
**Testing**: Vitest 5.x (`pnpm test`), TypeScript compiler (`pnpm type-check`), ESLint (`pnpm lint`), Next.js production build (`pnpm build`)  
**Target Platform**: Linux / Windows Node server & web browser (Arabic RTL primary locale)  
**Project Type**: Full-stack Next.js monolith + idempotent ERPNext bootstrap scripts  
**Performance Goals**: Zero extra blocking round trips on slot reads; Redis-cached `Appointment Type` & catalog resolution (`<= 1` cache read in steady state)  
**Constraints**:  
- Must adhere strictly to Constitution Principle IV (no vendor core DocType schema mutation or `Property Setter` on `Patient Appointment.duration`).  
- `Clinic Room 1` has `overlap_appointments: 0`, so ERPNext native `appointment_end_datetime` MUST equal `start + trueDurationMinutes` to allow back-to-back bookings.  
- Strict TypeScript (`no any`), centralized config in `src/config/appointments.ts`, pure domain functions (`<= 20` lines, max nesting `3`).  
**Scale/Scope**: ~14 files across config, errors, appointments domain/infrastructure/application, admin desk/actions, public booking, ERPNext setup script, and targeted Vitest test suites.

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Pre-Design Check | Post-Design Re-Check | Evidence / Notes |
|---|---|---|---|
| **I. Fail Loud — Zero Silent Fallbacks** | PASS | **PASS** | Post-create assertion in `bookAppointment` & `rescheduleAppointment` checks ERPNext `duration === expected` AND `custom_duration_minutes === expected` (plus snapshot presence); mismatches trigger compensatory delete/cancel rollback + `AppointmentDurationPersistenceError`. Explicit `Custom Field` reads fail loud with `ConfigurationError` if unprovisioned. Mutable `serviceOverride?.custom_duration_minutes` masking removed from read paths. |
| **II. No Hardcoded Values** | PASS | **PASS** | Duration-type suffix pattern, pre-seeded clinical durations (`[5, 10, 15, 20, 25, 30, 40, 45, 60, 90]`), max duration guard (`480`), and Redis cache prefix/TTL centralized in `src/config/appointments.ts`; localized fallback copy (`'كشف عيادة'` / `'Clinical Consultation'`) centralized in `src/copy/appointments.ts`. |
| **III. Domain Isolation & Clean Code** | PASS | **PASS** | Pure `resolvePersistedAppointmentDuration` and `resolveAppointmentServiceLabel` live in `src/modules/appointments/domain/appointment-duration-snapshot.ts` (short single-purpose helpers `<= 20` lines, no `any`). ERPNext HTTP calls live cleanly in `appointment-type.repo.ts` and `appointment.repo.ts`. |
| **IV. Non-Destructive External Integration** | PASS | **PASS** | Option A (`Property Setter` on core `duration.fetch_if_empty`) explicitly rejected. Solution uses standard `Appointment Type` Healthcare master data + `custom_*` `Custom Field`s (`custom_duration_minutes`, `custom_catalog_item_id`, `custom_price_snapshot`) paired with portal adapter resolution. |
| **V. Multi-Tenant Isolation & Auth Integrity** | PASS | **PASS** | Preserves `requireStaff` (`receptionBookAppointmentAction`, `receptionRescheduleAppointmentAction`, `getPatientQuickCardDataAction`) and session ownership checks. `Appointment Type` & `Appointment` keys scoped deterministically. |
| **VI. Security By Default** | PASS | **PASS** | `custom_price_snapshot` JSON parsed via `MultiServicePriceSnapshotSchema.safeParse`; parameterized ERPNext filters (`encodeURIComponent`); no credentials hardcoded; compensatory cleanup handles cancellation cleanly. |
| **VII. Strict Verification Gate** | PASS | **PASS** | Automated tests cover domain snapshot resolver, `Appointment Type` resolver, fail-loud mismatch rollback, adjacent `1:45` (`15m`) + `2:00` (`15m`) booking & overlap, `10m` & `25m` multi-service persistence, reschedule parity, friendly conflict labels, and full `pnpm lint && pnpm type-check && pnpm test && pnpm build`. |

---

## Project Structure

### Documentation (this feature)

```text
specs/058-appointment-duration-persistence/
├── spec.md                              # Stakeholder & behavior specification
├── checklists/
│   └── requirements.md                  # Spec quality validation checklist
├── research.md                          # Phase 0 empirical audit & architecture decisions
├── data-model.md                        # Phase 1 entities, precedence & ERPNext fields
├── contracts/
│   └── appointment-duration.contract.md # Domain, repo, action & script contracts
├── quickstart.md                        # Provisioning & 15-min E2E verification runbook
├── plan.md                              # This file
└── tasks.md                             # Phase 2 executable task breakdown (/speckit-tasks)
```

### Source Code (repository root)

```text
scripts/erpnext-finance/
├── 06-setup-appointment-duration-support.js  # Idempotent Custom Field + Appointment Type provisioner & --verify
└── setup-all.js                              # Register step 06 into master ERPNext bootstrap runner

src/config/
└── appointments.ts                           # Add appointmentTypes config (no inline Arabic copy)

src/copy/
└── appointments.ts                           # Add fallbacks.defaultServiceLabel in ar/en

src/lib/
├── errors.ts                                 # Add AppointmentDurationPersistenceError
└── erpnext/
    ├── appointment-schema-guard.ts           # Shared 417 missing custom-field -> ConfigurationError translator
    ├── types.ts                              # Extend AppointmentDocSchema with practitioner & custom duration/snapshot fields
    └── services.ts                           # Update getPatientAppointments query fields + fail-loud 417 schema guard

src/app/
└── page.tsx                                  # Map authoritative practitionerId, durationMinutes, itemId, serviceName for portal widget

src/modules/appointments/
├── domain/
│   └── appointment-duration-snapshot.ts      # Pure authoritative duration & service-label resolver
├── infrastructure/
│   ├── appointment-type.repo.ts              # ensureDurationAppointmentType + Redis cache + fail-loud check
│   └── appointment.repo.ts                   # Read custom_* fields + use snapshot duration & friendly serviceName
└── application/
    ├── book-appointment.action.ts            # >= 1m guard, resolve duration Appointment Type + pre-side-effect verify/rollback
    └── reschedule-appointment.action.ts      # Read snapshot duration + resolve Appointment Type + pre-side-effect verify/rollback

src/modules/admin/
└── appointment-desk.ts                       # Fetch custom_* fields; replace mutable override masking with persisted snapshot

src/actions/
├── admin.ts                                  # Return durationMinutes/serviceName; update Quick Card to snapshot precedence
├── appointments.ts                           # Return durationMinutes/serviceName consistently on reschedule/book
└── public-booking.ts                         # Return confirmation.durationMinutes & friendly serviceName from bookAppointment

test/modules/appointments/
├── appointment-duration-snapshot.test.ts     # Unit tests for precedence, corrupt JSON guard, fail-loud null, localized multi-service labels
├── appointment-type-repo.test.ts             # Unit tests for cache hit, base reuse, auto-create, race handling, mismatch fail-loud
├── appointment-duration-persistence.test.ts  # Integration tests for 15m adjacent 2:00, 10m, 25m multi-service, >=1m guard, pre-side-effect rollback, reschedule
├── appointment-repo-duration.test.ts         # Tests for getBookedIntervals & getRangeBookedAppointments snapshot + 417 guard
├── action-duration-parity.test.ts            # Tests covering public-booking, admin quick card, appointment-desk, and patient portal parity
└── conflict-service-labels.test.ts           # Tests covering friendly localized service labels (single, multi-service, legacy/retired)
```

**Structure Decision**: Uses the existing Next.js modular clean architecture (`src/modules/{domain,infrastructure,application}`, `src/actions`, `src/config`, `src/lib`, `scripts/erpnext-finance`, `test/modules/appointments`) without introducing competing navigation or parallel storage layers.

---

## Phased Technical Design Notes

### Phase A: Configuration, Error Types & Non-Destructive ERPNext Provisioning
1. Add typed `appointmentTypes` configuration (`baseTypeFallback`, `durationNameSeparator`, `durationSuffix`, `maxDurationMinutes`, `preseededDurationsMinutes`, `cacheKeyPrefix`, `cacheTtlSeconds`) in `src/config/appointments.ts`, and `fallbacks.defaultServiceLabel` in `src/copy/appointments.ts` (`ar` `'كشف عيادة'`, `en` `'Clinical Consultation'`).
2. Add `AppointmentDurationPersistenceError` in `src/lib/errors.ts` carrying `{ appointmentId, expectedDuration, actualNativeDuration, actualCustomDuration, rollbackSucceeded, remediationHint }`, plus shared `assertAppointmentSchemaError` in `src/lib/erpnext/appointment-schema-guard.ts`.
3. Create `scripts/erpnext-finance/06-setup-appointment-duration-support.js` following the exact idempotent `--execute` / dry-run convention of `04-create-appointment-custom-fields.js`, plus a read-only `--verify` flag that exits non-zero on missing `Patient Appointment` fields (`custom_duration_minutes`, `custom_catalog_item_id`, `custom_price_snapshot`) or missing/mismatched preset `Appointment Type` records (`Nutrition Consultation - {N}m`). Wire into `scripts/erpnext-finance/setup-all.js`.

### Phase B: Pure Domain Resolution & Infrastructure Adapters
1. Create `src/modules/appointments/domain/appointment-duration-snapshot.ts` exporting `resolvePersistedAppointmentDuration` (fail loud `ServiceConfigurationError` by default when all 3 sources are absent/non-positive unless `allowLegacyNullFallback: true` is opted in) and `resolveAppointmentServiceLabel` (zero external I/O, small single-purpose functions `<= 20` lines).
2. Create `src/modules/appointments/infrastructure/appointment-type.repo.ts` handling Redis caching, base `Appointment Type` lookup, duration-scoped `Appointment Type` lookup/creation (`DuplicateEntry` safe), and `default_duration` verification.
3. Update `src/modules/appointments/infrastructure/appointment.repo.ts` (`getBookedIntervals` & `getRangeBookedAppointments`) to fetch `custom_duration_minutes`, `custom_catalog_item_id`, and `custom_price_snapshot`, load cached catalog names for code-to-Arabic lookup (`new_visit` -> `'كشف جديد'`), translate missing-field 417 HTTP errors via `assertAppointmentSchemaError`, and return exact `endMinutes` & localized `serviceName`.

### Phase C: Booking, Rescheduling & Operational Read Parity
1. Update `bookAppointment` (`src/modules/appointments/application/book-appointment.action.ts`) and `rescheduleAppointment` (`src/modules/appointments/application/reschedule-appointment.action.ts`) to guard `durationMinutes >= 1`, resolve the duration-matched `appointment_type`, write all custom duration/snapshot fields, inspect the `POST` response immediately BEFORE Redis/quota/notification/cancellation side effects, roll back on mismatch (`DELETE` -> `Cancelled`), and return `{ durationMinutes, serviceName }` (joining multi-service names with `' + '`).
2. Update `src/modules/admin/appointment-desk.ts`, `src/actions/admin.ts` (`getPatientQuickCardDataAction`, `receptionBookAppointmentAction`, `receptionRescheduleAppointmentAction`), `src/actions/public-booking.ts`, `src/actions/appointments.ts`, and Patient Portal (`src/lib/erpnext/types.ts`, `src/lib/erpnext/services.ts`, `src/app/page.tsx`) so every write confirmation and read view uses authoritative persisted snapshot duration, surfaces missing-schema 417 via `assertAppointmentSchemaError`, and never masks missing data with live catalog overrides.

---

## Complexity Tracking

No Constitution violations or exemptions required. All work operates strictly within Principle I–VII guardrails.
