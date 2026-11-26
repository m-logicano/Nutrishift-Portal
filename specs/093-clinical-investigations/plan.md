# Implementation Plan: Clinical Labs & Investigations Platform

**Branch**: `093-clinical-investigations` | **Date**: 2026-11-25 | **Spec**: [specs/093-clinical-investigations/spec.md](./spec.md)

**Input**: Feature specification from `/specs/093-clinical-investigations/spec.md` + audited chat plan ("Clinical Investigations Clean Architecture Plan").

---

## Summary

Deliver an enterprise-grade, clean-architecture **Clinical Labs & Investigations Platform** tailored for **100% external commercial diagnostic laboratories and imaging centers** (zero clinic phlebotomy or lab bench billing), keeping verified diagnostic results **clinician-facing** with **on-demand bilingual PDF clinical report exports**:

1. **Dynamic Catalog & Multi-Scope Order Panels (`src/modules/investigations/domain/` & `infrastructure/`)**:
   - Runtime-editable MariaDB catalog (`investigation_categories`, `investigation_catalog_items`, `investigation_analyte_definitions`, `investigation_reference_ranges`, `investigation_aliases`, `investigation_panel_templates`) seeded initially from Marely HMS `Lab Test Template` / `Clinical Procedure Template` datasets.
   - Zero hardcoded test lists, aliases, or 200-test caps; supports single, compound, and descriptive tests plus clinic-global and practitioner-personal multi-domain order panels.
2. **Standardized Google Gemini AI Pipeline + Native Workflow Orchestration (`src/modules/ai/` + `src/modules/workflows/`)**:
   - Extends `IStructuredExtractor` (`@google/genai`) with configurable `AIExtractionProfile` definitions (no hardcoded model strings) and multi-panel diagnostic extraction schemas (order-aware or open multi-test PDFs).
   - Registers investigation triggers & actions into `WorkflowRegistryService` via `src/lib/bootstrap/register-workflow-actions.ts`, executing asynchronous dispatch, `WaitForWebhook` patient upload suspension, AI extraction, critical alerts, Marely HMS EHR sync, and `ClinicalActionEvaluator` feedback via BullMQ and `portal_outbox_events`.
3. **Deterministic Fail-Loud Evaluation & Human Verification Governance**:
   - `AbnormalFlagEvaluator` validates unit compatibility & deterministic SI/conventional conversions (`unit_mismatch` / `unevaluated` fail loud — never silently `'normal'`), resolves patient age/sex reference bounds, and flags AI/lab-printed discrepancies.
   - Multi-strategy catalog normalizer strips container headings, expands group headers cleanly, guards short-token collisions (`K`, `Na`, `PT`), and preserves ambiguous candidates for clinician resolution.
   - Optimistic concurrency (`version` → `ConflictError`), SHA-256 duplicate document rejection, explicit `ad_hoc_external` order linkage invariants, immutable `VerificationAudit` diffs, and indexed `investigation_observations` (`<20ms` SQL trend queries).
4. **Compliant UI Surfaces & Shared Scoped Upload Portal (`src/modules/upload-tokens/`)**:
   - **Clinic Nested App Router Routes** (`/admin/investigations`, `/orders/[orderId]`, `/results/[resultId]/review`, `/catalog`).
   - **Unified Single-Patient Dossier Integration** inside `PatientProfileWorkspace.tsx` (`?section=investigations` warmed via `GET /api/admin/patients/[id]/sections`, preserving Rule 1, Rule 9, Rule 15, and Rule 17).
   - **Zero-PII Scoped Upload Portal** (`/upload/[token]`) powered by SHA-256 hashed Redis tokens, magic-byte validation, IP rate limits, and light clinical design tokens (`#1C3B2B` / `#C59B48`).
   - **Bilingual Printable Outputs** (`@media print` pattern matching `InBodyReportPrintDialog`) for order requisitions (with optional upload QR) and clinician-approved report exports.

---

## Technical Context

**Language/Version**: TypeScript 5.x (`strict: true`, zero `any`)  
**Primary Dependencies**: Next.js `16.4.6` (App Router), React `19.3.0`, `@google/genai ^2.31.0`, `zod ^4.6.7`, `bullmq ^6.5.0`, `ioredis ^6.0.0`, `mysql2 ^3.24.6`, `@sentry/nextjs ^11.9.0`, `qrcode.react ^4.2.0`, Tailwind CSS 4, shadcn/ui (`@radix-ui/*`), `react-hook-form ^7.91.0`  
**Storage**:
- MariaDB 10.6+ (`nutrishift_portal`, sequential migration `047-create-investigations-tables.sql`, `formatMariaDbDateTime` `Africa/Cairo` timestamps, `tenant_id` multi-tenancy)
- Marely HMS / ERPNext Healthcare v15 (`Lab Test Template`, `Lab Test Template Category`, `Clinical Procedure Template`, `Lab Test`, `Clinical Procedure`, private `File` with `is_private = 1`)
- Redis (`ioredis`) for SHA-256 scoped upload tokens, sliding-window IP rate limits, and BullMQ workflow queues  
**Testing & Static Verification**: Vitest `^5.0.5` (`pnpm test`), Testing Library, `tsc --noEmit` (`pnpm type-check`), ESLint (`pnpm lint`), Dependency Cruiser (`pnpm lint:boundaries`), Next.js Production Build (`pnpm build`)  
**Target Platform**: Web Admin Clinical Portal (`/admin/investigations*`, `/admin/patients/[id]?section=investigations`) + Unauthenticated Token-Gated Upload Portal (`/upload/[token]`)  
**Performance Goals**: `< 20ms` SQL execution for 5-year longitudinal `investigation_observations` queries; `< 200ms` end-to-end trend rendering; `O(1)` Redis upload token lookups  
**Constraints**:
- **External Labs Only**: Zero `Sample Collection`, lab technician payroll, or clinic-side lab bench invoicing
- **Clinician-Facing Results**: Zero unverified drafts or interactive trend charts exposed on customer portal; patient exports strictly clinician-approved PDFs
- **Zero Backward Compatibility**: Clean canonical schema from day one; no legacy JSON blobs, integer `0/1` status flags, or `@deprecated` shims
- **Fail Loud & Zero Hardcoding**: Catalog, aliases, reference ranges, conversion factors, panels, and AI extraction profiles stored dynamically in DB; structural bounds/routes in `src/config/investigations.ts`; bilingual copy in `src/copy/investigations.{ar,en}.ts`
- **Dependency Isolation**: Enforced via `.dependency-cruiser.cjs` (`workflows-domain-isolation`, `workflow-actions-singleton-isolation`, `no-spec-imports`)

---

## Constitution Check

*GATE: Verified Pre-Design AND Post-Phase 1 Design.*

| Principle / Rule | Status | Verification & Enforcement Details |
|---|---|---|
| **I. Fail Loud (Never Silent Fallbacks)** | ✅ PASS | Incompatible units yield `flag = 'unit_mismatch'`; unparseable lab bounds yield `flag = 'unevaluated'`; ambiguous matches preserve candidate lists (`mappingStatus = 'ambiguous'`); stale edits throw `ConflictError`; HTTP 429 fails fast without retry loops; invalid/expired upload tokens throw explicit 401/410. |
| **II. No Hardcoded Values** | ✅ PASS | Catalog items, analytes, demographic ranges, unit conversions, aliases, panels, and AI extraction profiles live dynamically in MariaDB (`047`); structural limits, route builders, and cache tags live in `src/config/investigations.ts`; AR/EN copy lives in `src/copy/investigations.{ar,en}.ts`. |
| **III. Plan Before Act** | ✅ PASS | Complete `spec.md`, `research.md`, `data-model.md`, `contracts/*.contract.ts`, `quickstart.md`, and `plan.md` authored prior to implementation (`tasks.md` next via `/speckit-tasks`). |
| **IV. Non-Destructive External Integration** | ✅ PASS | Reads Marely HMS master templates non-destructively; projects verified results to native `Lab Test` / `Clinical Procedure` DocTypes via `IInvestigationEhrPort` following mandatory live `inspect_doctypes.py` audit (`Rule 14`); zero vendor core edits. |
| **V. SOLID & View-Component Separation** | ✅ PASS | Strict 4-layer DDD (`domain/`, `application/`, `infrastructure/`, `views/` + `app/`). Extensible `IInvestigationAlertSink`, `IInvestigationEhrPort`, and `IUploadTargetHandler` registries (OCP + DIP). Clinic-wide views use Nested Routes; single-patient dossier uses canonical `PatientProfileWorkspace` (`Rule 1`, `Rule 2`, `Rule 3`, `Rule 9`). |
| **VI. Strict Type Safety & Boundary Validation** | ✅ PASS | `strict: true`, zero `any`. All boundaries (AI JSON payloads, Marely HMS responses, form inputs, Redis tokens, DB rows) parsed via Zod schemas (`contracts/`). Semantic scalar kinds preserved (`integer`, `decimal`, `percentage`, `ratio`, `qualitative_enum`, `text`). |
| **VII. Test-Driven Verification & Gate** | ✅ PASS | Co-located Vitest tests for evaluators, converters, catalog matchers, optimistic locking, tokens, and workflow actions. Mandatory gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build` + `pnpm lint:boundaries`. |
| **Rules 12–18 (UI, Read Warming & Hydration)** | ✅ PASS | Server Actions strictly for mutations (`Rule 15`); dossier hydration via `GET /api/admin/patients/[id]/sections` (`Promise.allSettled`); persisted UI toggles via `useSyncExternalStore` (`Rule 17`); SSE alert feeds emit canonical `retry:` (`Rule 16`); light clinical design tokens (`#1C3B2B` / `#C59B48`) across all modals & `/upload/[token]` (`Rule 13`). |

---

## Project Structure

### Documentation (this feature)

```text
specs/093-clinical-investigations/
├── spec.md                                           # Approved feature specification
├── checklists/
│   └── requirements.md                               # Spec completeness checklist
├── research.md                                       # Phase 0 architectural decisions & supersession of 055
├── plan.md                                           # This file (/speckit-plan)
├── data-model.md                                     # Phase 1 ERD, state machines & MariaDB 047 schema design
├── quickstart.md                                     # Phase 1 end-to-end validation scenarios
└── contracts/                                        # Phase 1 boundary contracts (design-only)
    ├── investigation-catalog.contract.ts
    ├── investigation-order.contract.ts
    ├── investigation-result.contract.ts
    ├── investigation-ai-workflow.contract.ts
    └── upload-token.contract.ts
```

### Source Code Layout (Target Architecture — Repository Root)

```text
src/
├── config/
│   ├── investigations.ts                             # Structural bounds, duplicate hash rules, route/API builders, cache tags
│   └── permissions.ts                                # Add clinical:investigations:{read,order,ingest,verify,amend,catalog_manage,export}
├── copy/
│   ├── investigations.ar.ts                          # Arabic RTL clinical labels, errors, status copy, print text
│   ├── investigations.en.ts                          # English LTR clinical labels, errors, status copy, print text
│   └── investigations.ts                             # Locale selector helper
├── server/db/
│   ├── schema.ts                                     # Investigation & AI extraction profile table/Zod schemas
│   └── migrations/
│       └── 047-create-investigations-tables.sql      # 12 normalized tables (catalog, orders, results, observations, AI profiles)
├── modules/
│   ├── ai/                                           # Extended existing AI module (parameterized profiles + multi-panel extraction)
│   │   ├── extraction-profile.repo.ts
│   │   ├── extraction-prompt.builder.ts              # Extended for multi-panel order-aware & open extraction schemas
│   │   └── structured-extractor.ts                   # Resolves dynamic AIExtractionProfile instead of single static model literal
│   ├── upload-tokens/                                # Shared zero-PII Scoped Upload Portal (investigation_order + service_report)
│   │   ├── domain/
│   │   │   ├── upload-token.types.ts
│   │   │   └── upload-target-handler.port.ts
│   │   ├── application/
│   │   │   ├── scoped-upload-token.service.ts
│   │   │   └── process-patient-upload.service.ts
│   │   └── infrastructure/
│   │       ├── redis-upload-token.repo.ts
│   │       └── upload-target-registry.ts
│   └── investigations/
│       ├── domain/
│       │   ├── investigation.enums.ts
│       │   ├── catalog.types.ts
│       │   ├── order.types.ts
│       │   ├── result.types.ts
│       │   ├── abnormal-flag-evaluator.ts            # Unit check + SI conversion + demographic bounds + panic cutoffs
│       │   ├── unit-converter.ts                     # Deterministic exact stoichiometric/SI conversions
│       │   ├── catalog-matcher.ts                    # Container stripping, group expansion, short-token guard, ambiguity surfacing
│       │   ├── verification-audit.ts                 # Immutable diff audit + ConflictError
│       │   └── ports/
│       │       ├── catalog.repo.port.ts
│       │       ├── order.repo.port.ts
│       │       ├── result.repo.port.ts
│       │       ├── ehr.port.ts                       # Marely HMS projection interface
│       │       └── alert-sink.port.ts                # Self-registering clinical alert sink interface
│       ├── application/
│       │   ├── create-order.use-case.ts
│       │   ├── link-adhoc-to-order.use-case.ts
│       │   ├── ingest-documents.use-case.ts          # SHA-256 dedup + private File upload + workflow event emission
│       │   ├── extract-investigation.use-case.ts     # Invokes AI module + catalog-matcher + abnormal-flag-evaluator
│       │   ├── verify-result.use-case.ts             # Optimistic lock + audit diff + observation normalization + event publish
│       │   ├── export-clinical-report.service.ts     # Approved-only bilingual requisition & result summary builder
│       │   ├── biomarker-trends.service.ts           # Pure indexed SQL trend query service (no 'use server')
│       │   ├── catalog-admin.service.ts              # Dynamic CRUD + alias promotion + Marely template sync
│       │   └── workflow-actions.ts                   # Registers investigation triggers/actions (contracts import ONLY)
│       └── infrastructure/
│           ├── repositories/
│           │   ├── investigation-catalog.repo.ts
│           │   ├── investigation-order.repo.ts
│           │   ├── investigation-result.repo.ts
│           │   └── investigation-observations.repo.ts
│           ├── erpnext-investigation.gateway.ts      # Marely HMS adapter (Lab Test Template/Lab Test/Clinical Procedure)
│           ├── alert-sink-registry.ts                # Cockpit & Patient Header Banner sinks
│           └── seeders/
│               └── seed-investigations-from-hms.ts   # Idempotent baseline catalog & unit rule importer
├── lib/
│   ├── bootstrap/
│   │   └── register-workflow-actions.ts              # Wires registerInvestigationsWorkflowActions(registry)
│   └── patients/
│       └── patient-profile-sections.service.ts       # Hydrates 'investigations' section via Promise.allSettled
├── actions/
│   └── investigations.ts                             # Mutation-only Server Actions (order, link, verify, amend, promote alias, catalog)
├── app/
│   ├── api/
│   │   ├── admin/investigations/                     # HTTP GET read/warming & trend endpoints (Rule 15)
│   │   └── upload/[token]/route.ts                   # Public token validation & rate-limited magic-byte file upload
│   ├── upload/[token]/
│   │   ├── page.tsx                                  # Zero-PII light clinical patient upload portal
│   │   └── components/ScopedPatientUploadForm.tsx
│   └── admin/investigations/                         # Clinic-wide Nested App Router Routes (Rule 1 & Rule 2)
│       ├── layout.tsx
│       ├── page.tsx                                  # Queue & Critical Alerts Server Page
│       ├── views/InvestigationsQueueView.tsx
│       ├── orders/[orderId]/
│       │   ├── page.tsx
│       │   └── views/OrderDetailAndRequisitionView.tsx
│       ├── results/[resultId]/review/
│       │   ├── page.tsx
│       │   └── views/ResultSplitScreenReviewView.tsx
│       └── catalog/
│           ├── page.tsx
│           └── views/InvestigationCatalogManagerView.tsx
├── views/admin/patients/
│   └── PatientProfileWorkspace.tsx                   # Integrates 'investigations' section natively (?section=investigations)
└── components/
    └── admin/investigations/                         # Reusable UI widgets (TrendChart, AnalyteMatrix, OrderDialog, PrintDialogs)
```

**Structure Decision**: Adopts Nutrishift Portal's canonical 4-layer DDD module architecture inside `src/modules/investigations/` plus reusable `src/modules/upload-tokens/`, integrating strictly with existing `src/modules/ai/`, `src/modules/workflows/`, `src/modules/clinical-actions/`, and `PatientProfileWorkspace.tsx` while obeying `.dependency-cruiser.cjs` isolation rules.

---

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| None | N/A | Fully compliant with all 7 Constitutional Principles, Rules 1–18, and Dependency Cruiser boundaries. |
