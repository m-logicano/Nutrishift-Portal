# Implementation Plan: DB-Schema-Driven Assessment Viewing & Field Resolution Fix

**Branch**: `094-db-schema-driven-assessment-viewing` | **Date**: 2026-11-25 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/094-db-schema-driven-assessment-viewing/spec.md`

---

## Summary

Assessment viewing on `/admin/online-care/assessments/[id]` (exemplified by `cf5f2f08-fac2-4978-a616-0f592da3bcb7`) fails because: (1) `resolveFieldValue` strips Arabic characters to `""`, colliding every Arabic label with `rawUnmappedQuestions[0]` (`2`), and fails to resolve camelCase sections, `vitals`, or `internalAnswers`; (2) MariaDB `assessment_forms.form_schema_json` for `evu5SnvQzaus` was truncated to 2 sections in migration `045` (and `aevNFNY2Gcus` lacks `sections`); and (3) detail and patient-dossier assessment views still fall back to hardcoded `SEEDED_ASSESSMENT_FORMS`, `getDefaultFieldIcons()`, and 6 static legacy intake cards. This plan repairs DB form schemas via migration `047`, fixes Unicode-safe field resolution, removes hardcoded schema/card fallbacks in favor of MariaDB `assessment_forms`, and backs every fix with TDD unit tests.

---

## Technical Context

**Language/Version**: TypeScript 5.x (`strict: true`), Next.js 16 (App Router), React 19, Node.js  
**Primary Dependencies**: React, Lucide React, Zod 4, Tailwind CSS 4, `mysql2/promise`  
**Storage**: MariaDB (`assessment_forms`, `patient_assessments`) + ERPNext fallback read path  
**Testing**: Vitest (`pnpm test`), ESLint (`pnpm lint`), TypeScript (`pnpm type-check`), Next.js build (`pnpm build`)  
**Target Platform**: Web application (Nutrishift Admin Portal & Clinical Dossier)  
**Project Type**: Healthcare Clinical SaaS Web Application  
**Performance Goals**: Zero extra DB round-trips on `/admin/online-care/assessments/[id]`; single batched catalog lookup on patient dossier  
**Constraints**: Nutrishift light clinical theme (`#1C3B2B` forest, `#C59B48` ochre, white cards); `strict: true`, zero `any`; functions <= 20 lines, max nesting depth 3; AR (RTL) & EN (LTR) copy via `src/copy/`  
**Scale/Scope**: Assessment detail route (`/admin/online-care/assessments/[id]`), dynamic assessment renderer components, patient dossier assessment views (`/admin/patients/[id]`), and DB catalog migration `047`

---

## Constitution Check

*GATE: Evaluated against `.specify/memory/constitution.md`*

| Principle | Check | Status | Evidence / Notes |
|---|---|---|---|
| **I. Fail Loud** | No silent fallbacks or swallowed errors | **PASS** | Missing DB `formSchema` surfaces an explicit alert banner instead of silently rendering hardcoded 6 intake cards; empty normalized keys never match `rawUnmappedQuestions`. |
| **II. No Hardcoded Values** | Centralized config & copy | **PASS** | Removes `SEEDED_ASSESSMENT_FORMS` / `getDefaultFieldIcons()` fallbacks from assessment detail rendering; localized strings added to `src/copy/assessments.{ar,en}.ts`. |
| **III. Plan Before Act** | Documented plan before execution | **PASS** | Spec, research, data model, contracts, quickstart, and this plan completed prior to code edits. |
| **IV. Non-Destructive External Integration** | Open/Closed external systems | **PASS** | Preserves `url_params_json`, `prefillBindings`, `prefillSource`, and `urlParamKey` for Fillout/Google Forms/ERPNext; non-destructive migration `047` + `COALESCE` in `seedIgnore()`. |
| **V. SOLID & View-Component Separation** | Reusable UI in `components/`, views in `views/` | **PASS** | Pure resolution logic in `resolve-field-value.ts`, UI widgets in `src/components/admin/assessments/dynamic/`, full view orchestration in `src/views/admin/care/AssessmentDetailView.tsx`. |
| **VI. Strict Type Safety** | `strict: true`, zero `any`, Zod validation | **PASS** | Typed contracts in `contracts/db-schema-assessment-viewing.contract.ts`; `unknown` narrowing throughout. |
| **VII. Quality Gate** | TDD + full gate | **PASS** | Unit tests for `resolveFieldValue`, `AssessmentDetailView`, and `assessment-view-helpers`, plus `pnpm lint && pnpm type-check && pnpm test && pnpm build`. |

---

## Project Structure

### Documentation (this feature)

```text
specs/094-db-schema-driven-assessment-viewing/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── contracts/
    └── db-schema-assessment-viewing.contract.ts
```

### Source Code (repository root)

```text
src/
├── app/admin/online-care/assessments/[id]/
│   └── page.tsx                                      # Strict DB catalog lookup, passes vitals & submittedIdentity
├── views/admin/care/
│   ├── AssessmentDetailView.tsx                      # Removes 6 hardcoded legacy cards; explicit missing-schema notice + dynamic sections fallback
│   └── __tests__/
│       └── AssessmentDetailView.test.tsx             # Updated tests for DB schema, missing schema, vitals, and extra sections
├── components/admin/assessments/dynamic/
│   ├── resolve-field-value.ts                        # Unicode/Arabic normalization, camelCase/snake_case section match, vitals/identity/internalAnswers
│   ├── DynamicFormFieldItem.tsx                      # Localized booleans, selective font-mono, wrapping text
│   ├── DynamicFormSectionCard.tsx                    # Passes vitals & submittedIdentity context
│   ├── DynamicFormSchemaRenderer.tsx                 # Renders DB schema sections + extra un-schemed populated sections
│   └── __tests__/
│       └── resolve-field-value.test.ts               # TDD regression suite for cf5f2f08 & edge cases
├── components/admin/patients/assessments/
│   └── assessment-view-helpers.ts                    # Accepts optional DB form catalog map instead of static-only seed lookup
├── modules/assessments/
│   ├── domain/field-icons.ts                         # Remove static SEEDED_ASSESSMENT_FORMS default dependency where unused
│   └── infrastructure/repositories/
│       └── assessment-form-catalog.repo.ts           # Preserve admin-edited form_schema_json in seedIgnore() via COALESCE
├── config/forms/
│   └── seed-catalog.ts                               # Align evu5SnvQzaus 8 sections with evu5SnvQzausConfig
├── copy/
│   ├── assessments.ar.ts                             # Missing-schema notice & extra-sections localized copy
│   └── assessments.en.ts                             # English parity copy
└── server/db/migrations/
    └── 047-sync-assessment-form-schemas.sql          # Repair evu5SnvQzaus (8 sections) & aevNFNY2Gcus schemas in MariaDB
```

**Structure Decision**: Extends the existing Feature 091 modular layout (`src/components/admin/assessments/dynamic/`, `src/views/admin/care/`, `src/modules/assessments/`) with no new top-level architectural layers.

---

## Constitution Re-Check (Post-Design)

- **Fail Loud**: Verified — missing DB schema surfaces a visible operator alert rather than blank legacy intake cards; empty Unicode normalization never triggers false matches.
- **No Hardcoded Values**: Verified — DB `assessment_forms` is authoritative; copy lives in `src/copy/assessments.{ar,en}.ts`.
- **Non-Destructive Integration**: Verified — `prefillBindings` and `urlParams` preserved; `seedIgnore` protects customized schemas.
- **Type Safety & Clean Code**: Verified — strict TypeScript contracts, small single-responsibility helpers (`<= 20` lines), no `any`.
- **Verification Gate**: `pnpm lint && pnpm type-check && pnpm test && pnpm build` + live DB migration check.

---

## Complexity Tracking

No constitution violations or justified exceptions required.
