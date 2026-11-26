# Implementation Plan: Multi-Scope Food Recall System

**Branch**: `085-food-recall-system` | **Date**: 2026-11-20 | **Spec**: [specs/085-food-recall-system/spec.md](spec.md)

---

## Summary

Implement a two-tier longitudinal dietary food recall system in Nutrishift Portal supporting multi-scope horizons (`24-h`, `72-h`, `1-week`, and `custom` N-day). External submissions from Fillout, Tally, or internal forms are ingested into the existing `patient_assessments` table (`assessment_type = 'food_recall'`) using database-driven schema mapping (`assessment_forms.form_schema_json`) and resilient JSON sanitization.

In the Patient Profile, clinicians can filter and review the longitudinal recalls ledger, view an itemized printable clinical document modal, and explicitly pin an approved recall's compact summary (<1 KB) to ERPNext `PatientDoc.custom_pinned_food_recall_json` to appear in the Medical Dossier ("البيانات الطبية").

---

## Technical Context

**Language/Version**: TypeScript 5.x, Node.js 20+  
**Primary Dependencies**: Next.js 16 (App Router), React 19, Lucide React, Tailwind CSS 4, Zod 3.x, `@hookform/resolvers/zod`, `react-hook-form`  
**Storage**: MariaDB 10.6+ (`patient_assessments`), ERPNext Marley HMS (`PatientDoc.custom_pinned_food_recall_json`)  
**Testing**: Vitest (`pnpm test`), `@testing-library/react`  
**Target Platform**: Web (Responsive Desktop, Tablet, Print)  
**Project Type**: Healthcare SaaS / Clinical Nutrition Portal  
**Performance Goals**: Sub-50ms schema validation, instant in-memory filtering of recalls table, <1KB pinned payload footprint on ERPNext  
**Constraints**: Fully compliant with RTL Arabic default and LTR English; zero hardcoded copy; strict App Router data fetching (Rule 15: mutations only via Server Actions; read warming via GET Route Handlers); MariaDB datetime format invariants  
**Scale/Scope**: Ingestion pipeline, 1 new migration, 1 adapter, 2 Server Actions, 1 GET endpoint extension, 4 UI components/modals, comprehensive test suite  

---

## Constitution Check

*GATE: All core principles from `.specify/memory/constitution.md` evaluated.*

| Principle | Status | Analysis & Compliance Plan |
|---|---|---|
| **I. Fail Loud** | ✅ PASS | Schema mismatches, corrupted JSON payloads that cannot be repaired, and unapproved pin attempts throw explicit domain errors with structured context. No silent `??` fallbacks. |
| **II. No Hardcoded Values** | ✅ PASS | All constants, meal slots, scope identifiers, and thresholds in `src/config/food-recall.ts`. All user-facing Arabic and English copy in `src/copy/food-recall.ar.ts` and `src/copy/food-recall.en.ts`. |
| **III. Plan Before Act** | ✅ PASS | Design artifacts (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`) prepared and verified prior to implementation. |
| **IV. Non-Destructive External Integration** | ✅ PASS | Recalls stored in local `patient_assessments` (MariaDB); ERPNext Patient extension is strictly non-destructive via a single custom field `custom_pinned_food_recall_json`. |
| **V. SOLID & View-Component Separation** | ✅ PASS | Separation between platform transport (`FilloutAdapter`) and schema mapping (`FoodRecallSchemaAdapter` via `IFormSchemaAdapter`). Clean component/view boundary: `PatientFoodRecallsView` vs reusable modal and card widgets. |
| **VI. Strict Type Safety** | ✅ PASS | Comprehensive Zod schemas: `UnifiedFoodRecallAnalysisSchema` (Tier 1) and `PinnedFoodRecallSnapshotSchema` (Tier 2). `strict: true` with zero `any`. |
| **VII. Test-Driven Verification** | ✅ PASS | Co-located unit tests for sanitization, schema mapping, validation, and Server Actions. Full gate pass required: `pnpm lint && pnpm type-check && pnpm test && pnpm build`. |

---

## Project Structure

### Documentation (this feature)

```text
specs/085-food-recall-system/
├── spec.md              # Feature specification & user stories
├── plan.md              # This file (Architectural plan)
├── research.md          # Phase 0: Technical choices, sanitization, and architectural trade-offs
├── data-model.md        # Phase 1: Entity definitions, Zod schemas, DB migration
├── quickstart.md        # Phase 1: Manual and automated verification guide
└── contracts/           # Phase 1: Interface and endpoint contracts
    ├── food-recall-domain.contract.ts
    ├── food-recall-schema-adapter.contract.ts
    └── pin-recall-action.contract.ts
```

### Source Code Changes

```text
src/
├── config/
│   ├── food-recall.ts                            # [NEW] Constants, meal slots, defect categories, thresholds
│   ├── patient-profile.ts                        # Add food recall scope options & status styles
│   └── forms/
│       └── registry.ts                           # Register 'food_recall_v1' in FormSchemaAdapterRegistry
├── copy/
│   ├── food-recall.ar.ts                         # [NEW] Arabic copy for table, filters, modal, cards
│   ├── food-recall.en.ts                         # [NEW] English copy for table, filters, modal, cards
│   └── patient-profile.ar.ts / .en.ts            # Pinned card labels and profile headers
├── modules/assessments/
│   ├── domain/
│   │   ├── assessment.types.ts                   # Add 'food_recall' to AssessmentTypeSchema
│   │   ├── food-recall.types.ts                  # [NEW] UnifiedFoodRecallAnalysis & PinnedFoodRecallSnapshot schemas
│   │   └── __tests__/
│   │       └── food-recall.types.test.ts         # [NEW] Domain schema unit tests
│   ├── application/
│   │   ├── sanitize-recall-json.service.ts       # [NEW] Resilient JSON sanitization & UTF-8 normalization
│   │   ├── pin-patient-food-recall.action.ts     # [NEW] Server Action: Pin/unpin recall with optimistic lock
│   │   ├── ingest-assessment.action.ts           # Branch for 'food_recall' type and recall_scope column
│   │   └── __tests__/
│   │       ├── sanitize-recall-json.service.test.ts # [NEW] Sanitization unit tests
│   │       └── pin-patient-food-recall.action.test.ts # [NEW] Pinning action unit tests
│   └── infrastructure/
│       └── adapters/
│           ├── food-recall-schema.adapter.ts     # [NEW] IFormSchemaAdapter reading assessment_forms.form_schema_json
│           └── __tests__/
│               └── food-recall-schema.adapter.test.ts # [NEW] Adapter unit tests
├── server/
│   └── db/
│       └── migrations/
│           └── 036-food-recall-extensions.sql    # [NEW] recall_scope column and index on patient_assessments
├── views/admin/patients/
│   └── PatientProfileWorkspace.tsx               # Render food recalls view in assessments section
└── components/admin/patients/
    ├── PatientFullDossierCards.tsx               # Render PatientPinnedFoodRecallCard in medical subtab
    ├── PatientPinnedFoodRecallCard.tsx           # [NEW] Medical dossier pinned card component
    └── recalls/
        ├── PatientFoodRecallsView.tsx            # [NEW] Table of submitted recalls
        ├── PatientFoodRecallFiltersToolbar.tsx   # [NEW] Scope/status/date filter toolbar
        ├── PatientFoodRecallDocumentModal.tsx    # [NEW] High-fidelity clinical report & print modal
        └── PatientFoodRecallPinAction.tsx        # [NEW] Pin/unpin action button with dialog
```

---

## Implementation Steps

### Phase 1: Domain & Configuration (Foundations)
1. **Domain Types** (`src/modules/assessments/domain/food-recall.types.ts`):
   - Define `FoodRecallScopeSchema` (`'24-h' | '72-h' | '1-week' | 'custom'`).
   - Define `MacroTotalsSchema`, `ChronoMetricsSchema`, `FoodItemSchema`, `MealSlotSchema`.
   - Define `UnifiedFoodRecallAnalysisSchema` (Tier 1: full longitudinal ledger).
   - Define `PinnedFoodRecallSnapshotSchema` (Tier 2: compact medical dossier snapshot).
   - Add unit tests in `food-recall.types.test.ts`.
2. **Centralized Config & Copy**:
   - Create `src/config/food-recall.ts` (meal slots, macro targets, defect severities, chrono thresholds).
   - Create `src/copy/food-recall.ar.ts` and `src/copy/food-recall.en.ts`.
   - Extend `AssessmentTypeSchema` in `src/modules/assessments/domain/assessment.types.ts` with `'food_recall'`.

### Phase 2: Database Migration & Resilient Ingestion
1. **Database Migration** (`src/server/db/migrations/036-food-recall-extensions.sql`):
   - Add `recall_scope VARCHAR(16) DEFAULT NULL` column to `patient_assessments`.
   - Add index `idx_patient_assessments_recall` on `(patient_id, assessment_type, recall_scope, submitted_at)`.
2. **Sanitization Service** (`src/modules/assessments/application/sanitize-recall-json.service.ts`):
   - Strip non-UTF8 control characters, fix missing array commas, normalize whitespace.
   - Fail loud if raw payload remains unparseable after repair attempts.
   - Add unit tests in `sanitize-recall-json.service.test.ts`.
3. **Food Recall Schema Adapter** (`src/modules/assessments/infrastructure/adapters/food-recall-schema.adapter.ts`):
   - Implement `IFormSchemaAdapter` interface.
   - Read `assessment_forms.form_schema_json` to map questionnaire questions into structured days.
   - Register in `src/config/forms/registry.ts` under `'food_recall_v1'`.
   - Add unit tests in `food-recall-schema.adapter.test.ts`.
4. **Extend Ingestion Action** (`src/modules/assessments/application/ingest-assessment.action.ts`):
   - Wire `'food_recall'` branch: sanitize input, validate schema, populate `recall_scope` column.

### Phase 3: Pinned Snapshot Mutation (Server Action)
1. **Pin Action** (`src/modules/assessments/application/pin-patient-food-recall.action.ts`):
   - Validate that target assessment has status `'Approved'`.
   - Construct validated `PinnedFoodRecallSnapshot`.
   - Write snapshot to ERPNext `PatientDoc.custom_pinned_food_recall_json`.
   - Handle optimistic concurrency via `version` token on assessment record.
   - Revalidate patient profile paths (`revalidatePath('/admin/patients/[id]')`).
   - Add unit tests in `pin-patient-food-recall.action.test.ts`.

### Phase 4: UI Components & Patient Profile Integration
1. **Recalls Table & Filters Toolbar**:
   - `PatientFoodRecallFiltersToolbar.tsx`: Scope select, status select, date range, search.
   - `PatientFoodRecallsView.tsx`: Sortable table with date range, scope, status, calories, macro split, actions.
2. **Clinical Document Modal**:
   - `PatientFoodRecallDocumentModal.tsx`: Itemized per-day meals, macros, chrono indicators, defects list, proposed swaps, print styling (`@media print`).
3. **Medical Dossier Integration**:
   - `PatientPinnedFoodRecallCard.tsx`: Display pinned recall in "البيانات الطبية" subtab of `PatientFullDossierCards.tsx`.
   - `PatientFoodRecallPinAction.tsx`: Quick pin/unpin button in recalls view with confirmation dialog.
4. **Workspace Wiring**:
   - Wire `PatientFoodRecallsView` into `PatientProfileWorkspace.tsx` and `PatientAssessmentsPanel.tsx`.
   - Update `patient-profile-sections.service.ts` to include `custom_pinned_food_recall_json` in dossier fetch.

### Phase 5: Verification Gate
1. Run full verification suite: `pnpm lint && pnpm type-check && pnpm test && pnpm build`.
