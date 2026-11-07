# Implementation Plan: Doctor Service Customization & Appointment Booking Integration

**Branch**: `029-doctor-service-customization-booking-integration` | **Date**: 2026-11-06 | **Spec**: [specs/029-doctor-service-customization-booking-integration/spec.md](spec.md)

**Input**: Feature specification from `specs/029-doctor-service-customization-booking-integration/spec.md`

---

## Summary

Integrate doctor service customizations (`defaults.practitionerCustomizations`) configured in `/admin/catalog/practitioners` into the appointment booking lifecycle across `QuickBookingForm`, `QuickAppointmentDialog`, `ReceptionSlotGrid`, `getAvailableSlots`, and `bookAppointment`.

Key solutions:
1. Provide a canonical `resolveDoctorCustomization` and `resolveEffectiveCatalogItems` helper to handle exact and normalized practitioner ID matching, item filtering (by `allowed_service_ids` and `is_available`), and price/duration overrides.
2. Bind these effective rates and durations to the booking UI cards with visual indicators.
3. Compute `totalDurationMinutes` and `totalGrossFee` using effective values, ensuring slot generation reserves correct intervals.
4. Update `getAvailableSlots` to resolve duration overrides directly from `getDoctorCustomizationsFromCache()`.

---

## Technical Context

**Language/Version**: TypeScript 5.x, Node.js 20+  
**Primary Dependencies**: Next.js 16 (App Router), React 19, Zod, Tailwind CSS, Lucide React, ioredis  
**Storage**: Redis (cache key `clinic:defaults`, `clinic:catalog:overrides`), ERPNext v15 (MariaDB)  
**Testing**: Vitest  
**Target Platform**: Web application (Desktop & Tablet Reception Desk, Patient Portal)  
**Project Type**: Healthcare Clinical & Financial Appointment Portal  
**Performance Goals**: UI filtering in <5ms; slot generation in <150ms  
**Constraints**: Zero hardcoded strings/durations; fail loud on invalid state; strict TypeScript  
**Scale/Scope**: Affects 3 UI components, 2 server actions, 1 domain resolver module  

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- [x] **I. Fail Loud**: Missing services throw explicit `CatalogError` / `ServiceConfigurationError`. No silent fallback to default prices masking missing overrides.
- [x] **II. No Hardcoded Values**: All copy strings sourced from `src/copy/appointments.ts`; bounds and defaults sourced from domain types.
- [x] **III. Plan Before Act**: Plan generated, reviewed, and aligned before code modification.
- [x] **IV. Non-Destructive External Integration**: No alterations to ERPNext DocType schemas; all overrides handled through existing `ClinicDefaults` architecture.
- [x] **V. SOLID Architecture & View-Component Separation**: Reusable resolver lives in domain layer `src/modules/catalog/domain/`; UI components remain decoupled.
- [x] **VI. Strict Type Safety**: 100% type safety with Zod schemas and TypeScript strict mode. No `any`.
- [x] **VII. Test-Driven Verification**: Co-located unit and integration tests under `test/modules/catalog/`.

---

## Project Structure

### Documentation (this feature)

```text
specs/029-doctor-service-customization-booking-integration/
├── spec.md              # Feature specification
├── plan.md              # This implementation plan
├── research.md          # Phase 0 research & architectural decisions
├── data-model.md        # Phase 1 data entities and projection contracts
├── quickstart.md        # Verification walkthrough & test commands
└── contracts/
    └── booking-customization.contract.ts
```

### Source Code Impacted

```text
src/
├── modules/
│   ├── catalog/
│   │   ├── domain/
│   │   │   ├── practitioner-customization-resolver.ts  # [NEW] Canonical resolver & effective item projector
│   │   │   └── catalog.types.ts                       # Domain schemas
│   │   └── infrastructure/
│   │       └── redis-catalog.repo.ts                  # Cache repository
│   └── appointments/
│       └── application/
│           ├── get-available-slots.action.ts          # Uses doctor customization for slot duration
│           └── book-appointment.action.ts            # Uses doctor customization for price snapshot
├── components/
│   └── admin/
│       ├── QuickBookingForm.tsx                       # UI respects allowed services, custom rates/durations
│       ├── QuickAppointmentDialog.tsx                # Dialog respects allowed services, custom rates/durations
│       └── ReceptionSlotGrid.tsx                      # Slot grid receives customized requiredDurationMinutes
test/
└── modules/
    └── catalog/
        └── practitioner-customization-resolver.test.ts # [NEW] Unit tests for resolver and projection
```

---

## Implementation Phases

### Phase 0: Outline & Research (Completed)
- Documented doctor ID normalization, service filtering, card override rendering, and server action fallthrough gaps in `research.md`.

### Phase 1: Design & Contracts (Completed)
- Defined `EffectiveCatalogItem` projection model and `booking-customization.contract.ts`.
- Outlined runnable verification scenarios in `quickstart.md`.

### Phase 2: Domain Resolver & Unit Tests
- Create `src/modules/catalog/domain/practitioner-customization-resolver.ts`.
- Implement `resolveDoctorCustomization(customizations, practitionerId)`.
- Implement `resolveEffectiveCatalogItems(items, customization)`.
- Write unit tests in `test/modules/catalog/practitioner-customization-resolver.test.ts`.

### Phase 3: Appointment Actions Integration
- Update `getAvailableSlotsAction` in `get-available-slots.action.ts` to resolve duration overrides via `resolveDoctorCustomization`.
- Update `bookAppointment` in `book-appointment.action.ts` to use `resolveDoctorCustomization` for resilient ID matching.

### Phase 4: Reception UI Booking Forms Integration
- In `QuickBookingForm.tsx`:
  - Replace `defaults.practitionerServices` lookup with `resolveDoctorCustomization(defaults.practitionerCustomizations, practitionerId)`.
  - Filter `catalogItems` using `allowed_service_ids` and `is_available`.
  - Render effective rate and effective duration on service cards with an override badge.
  - Calculate `totalDurationMinutes` and `totalGrossFee` using effective values.
  - Auto-reset `selectedCatalogItemId` if doctor change invalidates the selected service.
- In `QuickAppointmentDialog.tsx`:
  - Apply the exact same filtering, card display, and duration/fee calculations.

### Phase 5: Verification Gate
- Run `pnpm lint && pnpm type-check && pnpm test`.
