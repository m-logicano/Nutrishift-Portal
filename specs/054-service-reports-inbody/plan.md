# Implementation Plan: Dynamic Service Reports Engine, Patient Profile Shell Refactor & InBody Dial H30 Integration

**Branch**: `054-service-reports-inbody` | **Date**: 2026-11-11 | **Spec**: [specs/054-service-reports-inbody/spec.md](./spec.md)

**Input**: Reviewed Two-Module Clinical Architecture (`architectural-review.md`) + `specs/054-service-reports-inbody/spec.md`

---

## Summary

Deliver Milestone 1 of NutriShift's diagnostic clinical platform while remediating all applicable architectural findings from `architectural-review.md` (`F-01`..`F-12`, `F-14`):
1. **Prerequisite P0 (Fix F-12 / Error Case #001 & Rule 9)**: Replace `PatientDetailsTabs.tsx` (409-line monolithic client switcher) with a clean Next.js App Router `PatientProfileLayout` + streamed Server Component nested routes (`/appointments`, `/documents`, `/vitals`, `/invoices`, `/audit`) before adding `/inbody`.
2. **Shared Platform Layer**: Implement schema-driven multimodal Gemini extraction (`src/modules/ai/structured-extractor.ts` using `@google/genai` `createPartFromBase64` + Zod v4 `z.toJSONSchema()` + three-category failure classification `F-06` + `buildExtractionPrompt` `F-10`) and a reusable `DocumentExtractionReview.tsx` split-screen widget (`src/components/diagnostics/`).
3. **Module 1 (`src/modules/service-reports/`)**: Build a typed Open/Closed Service Report system using semantic medical field scalars (`F-07`), `FormulaRegistry` (`F-02`), `ISyncAdapter` + `SyncAdapterRegistry` (`F-03`, `F-05`), typed discriminated `SyncRule` mappings validated at registration (`F-01`), separated `verify-report.service.ts` vs `execute-profile-sync.service.ts` (`F-04`), optimistic locking (`F-09`), immutable `VerificationAudit` (`F-08`), and per-target idempotent retry (`F-14`), launching end-to-end with **InBody Dial H30 (`SRV-INBODY-BASIC`)**.

---

## Technical Context

**Language/Version**: TypeScript 5.x (`strict: true`, zero `any`)  
**Primary Dependencies**: Next.js 16 (App Router), React 19, `@google/genai` `^2.31.0`, `zod` `^4.6.7` (native `z.toJSONSchema()`), React Hook Form, Tailwind CSS 4, shadcn/ui, Sentry (`@sentry/nextjs`)  
**Storage**: MariaDB 10.6+ (`nutrishift_portal`, `mysql2` pool + `executeQuery`, `formatMariaDbDateTime` Cairo timezone, migration `032`); ERPNext Healthcare v15 (`File`, `Vital Signs`, `Sales Invoice`); Redis 6379 (cache tags & distributed locks)  
**Testing**: Vitest (`pnpm test`), Testing Library  
**Target Platform**: Web Admin Portal (`src/app/admin/`)  
**Project Type**: Full-Stack Next.js App Router Healthcare Portal  
**Performance Goals**: < 200ms RSC per-route load (zero cross-tab overfetching); structured AI extraction timeout strictly bounded in `src/config/diagnostics.ts`  
**Constraints**:
- Fail loud at every layer; zero silent `?? 0` coercion on medical fields
- HTTP 429 quota limits never trigger immediate retry loops
- All strings/labels in `src/copy/`; all constants/thresholds in `src/config/`
- No ERPNext core DocType mutation (sync uses `ICareGateway.recordQuickVitals` and existing `File` API)  
**Scale/Scope**: Multiple clinic branches, `SRV-INBODY-BASIC` initial template + infinitely extensible future templates without core engine edits

---

## Constitution Check

*GATE: Passed pre-design AND post-Phase 1 design (all 14 review fixes verified).*

| Principle | Compliance Strategy | Status |
|---|---|---|
| **I. Fail Loud** | AI extractor classifies expected vs infra/429 vs schema failures loudly; optimistic lock throws `ConflictError`; `extract/sync` failures persist explicit error states and report to Sentry. | ✅ PASS |
| **II. No Hardcoded Values** | Routes, timeouts, retry counts, confidence thresholds, BIA limits in `src/config/diagnostics.ts`; English/Arabic labels & copy in `src/copy/diagnostics.ar.ts` & `diagnostics.en.ts`. | ✅ PASS |
| **III. Plan Before Act** | Full Spec Kit artifacts (`spec.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`, `plan.md`) completed before coding. | ✅ PASS |
| **IV. Non-Destructive External Integration** | Zero ERPNext DocType mutations; operational states in MariaDB (`032`); reuses `ICareGateway` and `uploadDocumentService` cleanly. | ✅ PASS |
| **V. SOLID & View-Component Separation** | Decomposes `PatientDetailsTabs.tsx` (`F-12`); splits verify vs sync (`F-04`); uses `ISyncAdapter` + `SyncAdapterRegistry` + `ICareGateway` (`F-03`, `F-05`). Reusable UI widgets in `src/components/diagnostics/`; views in `app/` or `views/`. | ✅ PASS |
| **VI. Strict Type Safety & Boundary Validation** | `Record<string, string>` and magic formula strings eliminated (`F-01`, `F-02`); semantic scalars (`F-07`); native `z.toJSONSchema()` + `.parse()` at AI/DB/Action boundaries. | ✅ PASS |
| **VII. Test-Driven Verification** | Co-located Vitest unit & integration suites covering formulas, registry extensibility, optimistic locks, AI error taxonomy, idempotent retry + full `pnpm lint && pnpm type-check && pnpm test && pnpm build`. | ✅ PASS |

---

## Project Structure

### Documentation (`specs/054-service-reports-inbody/`)

```text
specs/054-service-reports-inbody/
├── spec.md
├── research.md
├── data-model.md
├── quickstart.md
├── checklists/
│   └── requirements.md
├── contracts/
│   ├── structured-extractor.contract.ts
│   ├── service-report-template.contract.ts
│   ├── service-report.contract.ts
│   └── sync-adapter.contract.ts
└── plan.md
```

### Source Code Layout (Repository Root)

```text
src/
├── config/
│   ├── diagnostics.ts                        # Routes, AI timeout/retry limits, confidence thresholds, BIA bounds, shared uploadTokens config
│   └── permissions.ts                        # Verify/amend clinical role permissions
├── copy/
│   ├── diagnostics.ar.ts                     # Arabic labels, errors, FHIR status display text
│   └── diagnostics.en.ts                     # English labels, errors, FHIR status display text
├── server/db/
│   ├── schema.ts                             # Add ServiceReportEntitySchema & PatientInBodyAssessmentSchema
│   └── migrations/
│       └── 032-create-service-reports-tables.sql
├── modules/
│   ├── ai/
│   │   ├── extraction-prompt.builder.ts      # Auto-generates prompts & Zod schemas from field defs (F-10)
│   │   ├── structured-extractor.ts           # Generic @google/genai multimodal extractor + F-06 failure taxonomy
│   │   └── structured-extractor.test.ts
│   └── service-reports/
│       ├── domain/
│       │   ├── service-report.types.ts
│       │   ├── service-report-template.types.ts
│       │   ├── sync-adapter.port.ts          # ISyncAdapter port (F-03)
│       │   ├── sync-rule.types.ts            # Typed discriminated union SyncRule (F-01)
│       │   ├── verification-audit.types.ts   # Immutable AI vs human diff audit (F-08)
│       │   └── formulas/
│       │       ├── formula-registry.ts       # FORMULA_ID map + executeFormula() (F-02)
│       │       ├── body-composition.calc.ts  # BFM, FFM, Katch-McArdle BMR (reuses BMI from clinical/formulas.ts)
│       │       └── formula-registry.test.ts
│       ├── application/
│       │   ├── create-service-report.service.ts
│       │   ├── extract-service-report.service.ts
│       │   ├── verify-report.service.ts          # Verification & optimistic lock only (F-04)
│       │   ├── execute-profile-sync.service.ts   # Idempotent multi-target sync & single-target retry (F-04, F-14)
│       │   └── __tests__/
│       ├── infrastructure/
│       │   ├── service-report.repo.ts            # MariaDB repository (executeQuery, optimistic version WHERE)
│       │   ├── inbody-assessment.repo.ts         # MariaDB repository (UNIQUE service_report_id UPSERT)
│       │   ├── sync-adapter-registry.ts          # Self-registering ISyncAdapter map (F-03, F-05)
│       │   └── sync-adapters/
│       │       ├── register-adapters.ts
│       │       ├── inbody-ledger.adapter.ts      # Syncs to patient_inbody_assessments
│       │       └── erpnext-vitals.adapter.ts     # Injects ICareGateway -> recordQuickVitals
│       └── templates/
│           ├── template-registry.ts              # Validates syncRules & field keys fail-fast at registration
│           ├── inbody-h30-basic.template.ts      # SRV-INBODY-BASIC declarative definition
│           ├── inbody-catalog.seed.ts            # Ensures SRV-INBODY-BASIC (Account 4130) catalog setup & check helper
│           └── register-templates.ts
├── actions/
│   └── service-reports.ts                        # Zod-validated auth-guarded Next.js Server Actions
├── components/
│   ├── admin/patients/                           # Domain-named refactored reusable patient sub-ledger widgets
│   │   ├── PatientAppointmentsList.tsx
│   │   ├── PatientDocumentsGrid.tsx
│   │   ├── PatientVitalsTable.tsx
│   │   ├── PatientInvoicesList.tsx
│   │   ├── PatientAuditLogTable.tsx
│   │   └── PatientInBodyTrendsCard.tsx
│   └── diagnostics/                              # Shared UI widgets
│       └── DocumentExtractionReview.tsx          # Split-screen private preview + dynamic field editor + confidence UI
└── app/admin/
    ├── patients/[id]/
    │   ├── layout.tsx                            # Shared Patient Hero Card + nested sub-route nav (F-12 fix)
    │   ├── page.tsx                              # Overview / Appointments (fetches ONLY active slice)
    │   ├── documents/page.tsx
    │   ├── vitals/page.tsx
    │   ├── inbody/page.tsx                       # InBody Body Comp Ledger & Trends
    │   ├── invoices/page.tsx
    │   └── audit/page.tsx
    └── services/reports/
        ├── page.tsx                              # Clinic Service Reports Queue
        └── [reportId]/review/page.tsx            # Split-screen AI/LCD/Manual Review & Sync workspace
```

*(Note: `src/components/admin/PatientDetailsTabs.tsx` is deleted as part of Task 0 cleanup.)*

---

## Complexity Tracking

*Zero constitution violations. All 14 findings from `architectural-review.md` are resolved cleanly using standard SOLID abstractions, MariaDB parameterized queries, Zod v4 native JSON Schema generation, and Next.js App Router Nested Routes.*
