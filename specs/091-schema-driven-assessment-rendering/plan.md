# Implementation Plan: Dynamic Categorized Schema-Driven Assessment Form Renderer

**Branch**: `091-schema-driven-assessment-rendering` | **Date**: 2026-11-23 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/091-schema-driven-assessment-rendering/spec.md`

---

## Summary

The current assessment review route `/admin/online-care/assessments/[id]` hardcodes 6 static intake cards, causing non-intake forms (such as the 72-Hour Food Recall and Symptoms Complaint questionnaires) to display irrelevant empty cards with dashes (`-`).

This plan delivers a clean, polymorphic, schema-driven presentation layer:
1. Replaces hardcoded presentation cards with a generic, reusable `<DynamicFormSchemaRenderer />` and `<DynamicFormSectionCard />` that dynamically render categories and fields declared in `formDef.formSchema.sections`.
2. Adds a specialized **Clinical Intelligence Telemetry Banner** for Food Recall (cumulative calories, macro split % bar, chrono-nutrition windows, clinical defects, and proposed swaps).
3. Connects the Server Component page (`/admin/online-care/assessments/[id]/page.tsx`) to pass `formDef.formSchema.sections`, `assessmentType`, and resolved answer maps to `AssessmentDetailView`.
4. Maintains 100% backward compatibility and zero visual regression for standard intake assessments, fully backed by automated unit and integration tests.

---

## Technical Context

**Language/Version**: TypeScript 5.x, Node.js 24 / Next.js 16 (App Router), React 19  
**Primary Dependencies**: React, Lucide React (icons), Zod (schema validation), Tailwind CSS (styling)  
**Storage**: MariaDB (`patient_assessments`, `assessment_forms`)  
**Testing**: Vitest (`pnpm test`), ESLint (`pnpm lint`), TypeScript (`pnpm type-check`)  
**Target Platform**: Web application (Next.js App Router Admin Workspace)  
**Project Type**: Healthcare Clinical Web Application (Nutrishift Portal)  
**Performance Goals**: Instant client-side render (<50ms) for schema cards, zero additional database queries  
**Constraints**: Follow Nutrishift light clinical theme (`#1C3B2B` forest / `#C59B48` ochre / `#F8FAFC` background); `strict: true`, zero `any`; functions &le; 20 lines, max nesting depth 3  
**Scale/Scope**: Affects assessment review views across online care and patient workspace  

---

## Constitution Check

*GATE: Evaluated against `.specify/memory/constitution.md`*

| Principle | Check | Status | Evidence / Notes |
|---|---|---|---|
| **I. Fail Loud** | No silent fallbacks or swallows | **PASS** | Missing schema or empty values are explicitly represented with structured empty placeholders (`—`); unmapped questions surface in a dedicated card. |
| **II. No Hardcoded Values** | Centralized config & copy | **PASS** | All labels, titles, units, and badges are sourced from `formSchema` (AR/EN) or centralized `src/copy/assessments.*.ts` and `src/copy/food-recall.*.ts`. |
| **III. Plan Before Act** | Documented plan before execution | **PASS** | This `plan.md`, `spec.md`, `research.md`, and `data-model.md` formally establish scope before writing code. |
| **IV. Non-Destructive External Integration** | Non-destructive integration | **PASS** | No changes to ERPNext core DocTypes; uses local MariaDB catalog and schema definitions. |
| **V. SOLID & View-Component Separation** | Reusable components decoupled from full-screen views | **PASS** | `<DynamicFormSchemaRenderer />` and `<DynamicFormSectionCard />` live in `src/components/admin/assessments/dynamic/`; views stay in `src/views/admin/care/`. |
| **VI. Strict Type Safety** | `strict: true`, no `any`, Zod validation | **PASS** | All contracts and props strictly typed with Zod and TypeScript interfaces. Zero `any`. |
| **VII. Quality Gate** | All verification commands pass | **PASS** | Pre-merge requirement: `pnpm lint && pnpm type-check && pnpm test && pnpm build`. |

---

## Project Structure

### Documentation (this feature)

```text
specs/091-schema-driven-assessment-rendering/
├── spec.md              # Feature specification
├── plan.md              # This implementation plan
├── research.md          # Technical research & decisions
├── data-model.md        # Entities, view models & resolution matrix
├── contracts/
│   └── dynamic-form-renderer.contract.ts # Prop schemas and interfaces
├── quickstart.md        # Verification scenarios
├── checklists/
│   └── requirements.md  # Quality checklist
└── tasks.md             # Tasks (Phase 2 output)
```

### Source Code Changes

```text
src/
├── components/admin/assessments/
│   ├── dynamic/
│   │   ├── DynamicFormSchemaRenderer.tsx   # [NEW] Top-level dynamic schema sections renderer
│   │   ├── DynamicFormSectionCard.tsx      # [NEW] Responsive clinical card per schema category
│   │   └── DynamicFormFieldItem.tsx        # [NEW] Typed field renderer (scale, textarea, number, text)
│   ├── FoodRecallTelemetryBanner.tsx       # [NEW] Macro split bar, calorie averages, defect swaps
│   └── sections/                           # Legacy intake cards preserved for backward compatibility
├── views/admin/care/
│   ├── AssessmentDetailView.tsx            # [UPGRADE] Polymorphic schema-driven assessment detail view
│   └── __tests__/
│       └── AssessmentDetailView.test.tsx   # [UPGRADE] Comprehensive tests for food recall, intake, symptoms
├── app/admin/online-care/assessments/[id]/
│   └── page.tsx                            # [UPGRADE] Loads formDef.formSchema, passes schema & resolved data
└── modules/assessments/domain/
    └── assessment.types.ts                 # Form schema types (already defined in Feature 061)
```

---

## Implementation Phases & Strategy

### Phase 1: Dynamic Form Schema Components
1. Create `src/components/admin/assessments/dynamic/DynamicFormFieldItem.tsx`:
   - Formats values by `InternalFormFieldType` (`scale`, `textarea`, `number`, `date`, `text`, `select`).
   - Renders field icons dynamically via `FieldIcon`.
2. Create `src/components/admin/assessments/dynamic/DynamicFormSectionCard.tsx`:
   - Renders a clean Nutrishift light-theme card with `section.titleAr`/`titleEn` and icon.
   - Renders grid of `fields`.
3. Create `src/components/admin/assessments/dynamic/DynamicFormSchemaRenderer.tsx`:
   - Accepts `sections: InternalFormSection[]` and `allSectionsData`.
   - Maps sections to cards in a responsive 2-column grid.

### Phase 2: Food Recall Clinical Telemetry Banner
1. Create `src/components/admin/assessments/FoodRecallTelemetryBanner.tsx`:
   - Compact banner displaying 72h scope, recorded days, daily calorie average, P/C/F macro distribution bar, defect chips, and clinical swap proposals (reusing logic from `PatientFoodRecallDocumentContent`).

### Phase 3: Update Page & View Integration
1. Update `src/app/admin/online-care/assessments/[id]/page.tsx`:
   - Pass `formDef.formSchema.sections`, `assessmentType`, `recallScope`, `sections` to `AssessmentDetailView`.
2. Update `src/views/admin/care/AssessmentDetailView.tsx`:
   - Render `FoodRecallTelemetryBanner` when `assessmentType === 'food_recall'` and `sections.foodRecallAnalysis` is present.
   - Render `<DynamicFormSchemaRenderer />` using `schemaSections` and `sectionsData`.
   - Keep unmapped questions card at the bottom.

### Phase 4: Automated Verification & Snapshots
1. Upgrade `src/views/admin/care/__tests__/AssessmentDetailView.test.tsx`:
   - Test Food Recall renders day-by-day recall cards and macro telemetry with zero intake cards.
   - Test Intake form renders all 6 categories with zero visual regression.
   - Test Symptoms form renders chief complaints with severity scale chips.
2. Run full verification gate:
   `pnpm lint && pnpm type-check && pnpm test && pnpm build`.

---

## Constitution Re-Check (Post-Design)

- **Fail Loud**: Verified. Unmapped questions are never swallowed; schema lookup failures are logged.
- **No Hardcoded Values**: Verified. All text uses `formSchema` or `src/copy/`.
- **View-Component Separation**: Verified. Component library in `components/`, view assembly in `views/`.
- **Type Safety**: Verified. Zod schemas and TypeScript strict types throughout.
- **Verification Gate**: Verified. Tests cover all 3 scenarios.
