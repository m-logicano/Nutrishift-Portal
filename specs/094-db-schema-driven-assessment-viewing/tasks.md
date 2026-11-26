# Tasks: DB-Schema-Driven Assessment Viewing & Field Resolution Fix

**Input**: Design documents from `/specs/094-db-schema-driven-assessment-viewing/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/`  
**Tests**: Unit tests required per `systematic-debugging` (TDD) and Constitution Principle VII.

---

## Phase 1: Setup & Copy

- [X] T001 Add localized AR/EN copy keys for missing DB schema alert and extra recorded sections in `src/copy/assessments.ar.ts` and `src/copy/assessments.en.ts`

---

## Phase 2: Foundational — Unicode Field Resolution & Field Item Formatting (TDD)

**⚠️ CRITICAL**: Must complete before User Story 1 & 2 integration.

- [X] T002 [US1] Write failing unit tests for `resolveFieldValue` covering Arabic unmapped collision (`cf5f2f08`), camelCase/snake_case sections, `vitals` & submitted identity resolution, `internalAnswers`, and numeric `0` values in `src/components/admin/assessments/dynamic/__tests__/resolve-field-value.test.ts`
- [X] T003 [US1] Implement Unicode/Arabic-safe normalization, section-alias matching, `internalAnswers`/`genericQA` lookup, and `vitals`/submitted identity resolution in `src/components/admin/assessments/dynamic/resolve-field-value.ts`
- [X] T004 [P] [US1] Fix `DynamicFormFieldItem.tsx` boolean localization (`locale`) and selective `font-mono` / wrapping text display in `src/components/admin/assessments/dynamic/DynamicFormFieldItem.tsx`
- [X] T005 [US1] Thread `vitals` and `submittedIdentity` through `DynamicFormSectionCard.tsx` and `DynamicFormSchemaRenderer.tsx`, and render any extra populated `sections_json` keys not covered by `formSchema.sections`

---

## Phase 3: User Story 1 & 2 — DB Schema Primacy, Migration 047 & Removing Hardcoded Fallbacks

- [X] T006 [US1] Create MariaDB migration `src/server/db/migrations/047-sync-assessment-form-schemas.sql` updating `evu5SnvQzaus` (8 sections matching `evu5SnvQzausConfig` with preserved `prefillBindings` / `prefillSource` / `urlParamKey`) and `aevNFNY2Gcus` (`chief_complaints`), and align `src/config/forms/seed-catalog.ts`
- [X] T007 [US1] Update `seedIgnore()` in `src/modules/assessments/infrastructure/repositories/assessment-form-catalog.repo.ts` to preserve admin-edited `form_schema_json` (`COALESCE(form_schema_json, VALUES(form_schema_json))`)
- [X] T008 [US2] Write failing unit tests in `src/views/admin/care/__tests__/AssessmentDetailView.test.tsx` verifying DB-schema-only rendering, `vitals` resolution, missing-DB-schema explicit notice + dynamic sections fallback (no hardcoded 6 legacy cards)
- [X] T009 [US2] Remove `SEEDED_ASSESSMENT_FORMS` & `getDefaultFieldIcons()` fallbacks from `src/app/admin/online-care/assessments/[id]/page.tsx` and pass `vitals`, `submittedIdentity`, and `missingSchemaFormId` to `AssessmentDetailView`
- [X] T010 [US2] Remove hardcoded 6-card legacy fallback (`PersonalHistoryCard`, etc.) from `src/views/admin/care/AssessmentDetailView.tsx` and replace with explicit DB-schema-missing alert + dynamic recorded-sections renderer
- [X] T011 [US1] Apply migration `047-sync-assessment-form-schemas.sql` to local MariaDB and verify `assessment_forms` and `cf5f2f08-fac2-4978-a616-0f592da3bcb7` resolution

---

## Phase 4: User Story 3 — Patient Dossier DB Form Catalog Alignment

- [X] T012 [P] [US3] Add failing unit test for DB `formCatalog` precedence in `src/components/admin/patients/assessments/__tests__/assessment-view-helpers.test.ts`
- [X] T013 [US3] Update `resolveFormMeta`, `resolveAssessmentTitle`, and `calculateAssessmentTrajectories` in `src/components/admin/patients/assessments/assessment-view-helpers.ts` to accept optional DB `formCatalog` map
- [X] T014 [US3] Hydrate `formCatalog` in `src/lib/patients/patient-profile-sections.service.ts` (`fetchAssessmentsSection`) and pass through `PatientProfileWorkspace.tsx` -> `PatientAssessmentsPanel.tsx` -> `PatientAssessmentsCardsView.tsx` (rendering DB schema section titles when available)

---

## Phase 5: Verification Gate

- [X] T015 Run verification checks (`pnpm lint`, `pnpm type-check`, `pnpm test`, `pnpm build`) — all assessment & patient dossier checks passed (40/40 test files, 163/163 tests, 0 lint errors/warnings on touched files); pre-existing unrelated errors noted in `investigations` (`093-clinical-investigations`) and `service-reports`
