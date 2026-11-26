# Implementation Plan: 087-food-recall-google-form-portal-integration

**Branch**: `087-food-recall-google-form-portal-integration` | **Date**: 2026-11-21 | **Spec**: [spec.md](file:///c:/wamp64/www/Nutrishift-Portal/specs/087-food-recall-google-form-portal-integration/spec.md)

**Input**: Feature specification from `specs/087-food-recall-google-form-portal-integration/spec.md`

---

## Summary

Register the live 72-Hour Food Recall Google Form (`1ly3BoekCJ9OmoGIP6yIbAsJVxkYAqrOauy4-y77s02w`) into Nutrishift Portal's form catalog (`assessment_forms`) and configure an `auto_attach_manual_send` assignment rule in `assessment_assignment_rules`. This ensures that whenever an appointment is booked for a registered patient, the food recall questionnaire is automatically attached in `pending` status with prefilled patient parameters (name, phone, client code), allowing clinicians/staff to manually trigger personalized WhatsApp dispatches with a single click.

---

## Technical Context

**Language/Version**: TypeScript 5.x, Node.js 20+  
**Primary Dependencies**: Next.js 16 (App Router), React 19, mysql2, zod, vitest  
**Storage**: MariaDB 10.11+ / MySQL (`nutrishift-portal`), ERPNext Healthcare v15  
**Testing**: Vitest (`pnpm test`)  
**Target Platform**: Node.js / Docker on Linux & Windows (WAMP)  
**Project Type**: Full-stack Next.js Medical Practice Management Portal  
**Performance Goals**: < 10ms assignment rule resolution during appointment booking transaction  
**Constraints**: Zero regression to existing Fillout or internal intake forms; idempotent database migrations; strict type safety (no `any`); fail-loud error reporting  
**Scale/Scope**: Impacts all appointment bookings across branches and modalities  

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- [x] **I. Fail Loud**: Missing patient phone numbers during manual dispatch or database query errors throw explicit exceptions and display contextual UI error alerts.
- [x] **II. No Hardcoded Values**: Google Form IDs, URLs, and entry ID parameter keys are centralized in `src/config/forms/seed-catalog.ts` and migration SQL.
- [x] **III. Plan Before Act**: Fully documented in `spec.md`, `research.md`, `data-model.md`, and `contracts/`.
- [x] **IV. Non-Destructive External Integration**: Uses standard `assessment_forms` and `assessment_assignment_rules` tables without altering ERPNext native core DocTypes.
- [x] **V. SOLID Architecture**: Separation of URL building (`build-url.ts`), rule resolution (`rule-resolver.service.ts`), and dispatching (`book-appointment.action.ts`).
- [x] **VI. Strict Type Safety**: Validated by `GoogleFormsFoodRecallPrefillSchema` and strict TypeScript compilation.
- [x] **VII. Test-Driven Verification**: Covered by unit tests in `src/lib/assessments/` and `src/modules/assessments/`.

---

## Project Structure

### Documentation (this feature)

```text
specs/087-food-recall-google-form-portal-integration/
├── spec.md              # Feature specification
├── plan.md              # This file
├── research.md          # Design decisions and prefill entry mappings
├── data-model.md        # Table definitions and runtime lifecycle
├── contracts/           # TypeScript and Zod contracts
│   └── food-recall-registration.contract.ts
├── quickstart.md        # Verification and testing scenarios
└── tasks.md             # Tasks generated for execution
```

### Source Code (repository root)

```text
src/
├── config/
│   └── forms/
│       └── seed-catalog.ts                       # Single source of truth for platform seed defaults
├── lib/
│   └── assessments/
│       ├── build-url.ts                          # Generic URL builder handling Google Forms prefill
│       └── __tests__/
│           └── build-url.test.ts                 # Tests for Google Forms prefill query generation
├── modules/
│   └── assessments/
│       └── application/
│           └── __tests__/
│               └── rule-resolver.service.test.ts # Tests verifying auto_attach_manual_send matching
└── server/
    └── db/
        └── migrations/
            └── 040-seed-google-forms-food-recall-and-rule.sql # Idempotent MariaDB migration
```

---

## Implementation Phases

### Phase 1: Database Migration & Seed Catalog Alignment
- Create `src/server/db/migrations/040-seed-google-forms-food-recall-and-rule.sql`.
- Update `assessment_forms` for `nutrishift-food-recall-72h`:
  - `platform = 'google_forms'`
  - `base_url = 'https://docs.google.com/forms/d/e/1FAIpQLSdtLkQHqwsoDzsrWTx7SzO-R3wCzPOPcVvlJfdZF7kUAfY9MA/viewform'`
  - `url_params_json = JSON_OBJECT('nameKey', 'entry.1c90b87f', 'phoneKey', 'entry.33728e0c', 'codeKey', 'entry.25e2f1d5', 'appointmentKey', 'entry.133b97fc')`
- Update `assessment_assignment_rules`:
  - Seed rule `rule_seed_food_recall_auto_attach` with `assignment_mode = 'auto_attach_manual_send'`, `match_scope = 'all_appointments'`, `priority = 45`, `trigger_timing = 'on_booking'`.
- Update `src/config/forms/seed-catalog.ts` to mirror the migration.

### Phase 2: URL Builder Verification with Google Forms Entry IDs
- Add tests in `src/lib/assessments/__tests__/build-url.test.ts` verifying that `buildPersonalizedAssessmentUrl` correctly formats `entry.*` query strings for Google Forms.

### Phase 3: Rule Resolver & Booking Integration Verification
- Verify in `src/modules/assessments/application/__tests__/rule-resolver.service.test.ts` that both the primary medical assessment and `nutrishift-food-recall-72h` are resolved simultaneously for appointments.
- Verify that `bookAppointmentAction` creates dispatch records for both forms, but only auto-sends the form with `assignment_mode === 'auto_on_booking'`.

### Phase 4: Full Verification Gate
- Run `pnpm lint && pnpm type-check && pnpm test && pnpm build` to guarantee zero regressions.
