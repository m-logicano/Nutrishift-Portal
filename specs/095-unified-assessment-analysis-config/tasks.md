---
description: "Executable task list for Feature 095: Unified Schema-Driven Analysis Architecture (analysisConfig)"
---

# Tasks: Unified Schema-Driven Analysis Architecture (`analysisConfig`)

**Input**: Design documents from `/specs/095-unified-assessment-analysis-config/`  
**Prerequisites**: `plan.md` (required), `spec.md` (required), `research.md`, `data-model.md`, `contracts/unified-analysis-config.contract.ts`, `quickstart.md`

**Tests**: Required by `.specify/memory/constitution.md` Principle VII (`Test-Driven Verification & Quality Gate`) — write failing unit/integration tests FIRST before implementing production modules.

**Organization**: Tasks are grouped by Setup, Foundational prerequisites, each User Story (`US1`–`US4`) from `spec.md`, and final cross-cutting Polish so each increment is independently testable.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Maps directly to User Story in `spec.md` (`[US1]`, `[US2]`, `[US3]`, `[US4]`)
- Exact repository file paths are included in every task description.

---

## Phase 1: Setup (Shared Infrastructure & External Folders)

**Purpose**: Environment variables and external Google Drive folder hierarchy prerequisites.

- [X] T001 Add `N8N_WEBHOOK_BASE_URL=https://n8n.mdibridge.com/webhook` and `N8N_SYMPTOMS_WEBHOOK_URL` template keys under the n8n section in `.env.example` and `.env.local` (alongside existing `N8N_WEBHOOK_SECRET` and `LOCAL_NGROK_URL`) per Constitution II
- [X] T002 [P] Provision `3-symptoms-complaint-G_Docs-Ai-Analysed` (with `Docs` and `JSON` subfolders) under Google Drive folder `Readable-Form-Reponse` (`1GYovA23YX_5zEU53w8_xFziksMJXv792`) for account `nutrishift1@gmail.com` (`FR-009`)

---

## Phase 2: Foundational (Core Contracts & Unified Domain Taxonomy)

**Purpose**: Core domain Zod schemas and config constants that BLOCK all user stories.

**⚠️ CRITICAL**: No user story implementation can begin until T003–T006 pass.

- [X] T003 Create failing unit tests in `src/modules/assessments/domain/__tests__/analysis-config.schema.test.ts` asserting `ASSESSMENT_TYPES` equality (`['intake', 'weekly_checkin', 'monthly_reassessment', 'food_recall', 'symptoms']`), `FormAnalysisConfigSchema` constraints (`schemaVersion: z.string().min(1).default('clinical_analysis_v2')`, `webhookPath: z.string().min(1).optional()`, `webhookUrl: z.string().url().optional()`, refine `Boolean(cfg.webhookUrl || cfg.webhookPath)`, `telemetryBanner: z.enum(['none', 'food_recall_macros']).default('none')`, `strictValidation: z.boolean().default(true)`, `outputStructure: z.array(z.enum(['pros', 'cons', 'suggestedActions'])).default(['pros', 'cons', 'suggestedActions'])`), `AnalysisValidationDefectSchema` (`code: z.enum(['MISSING_SECTION', 'UNKNOWN_SECTION', 'INVALID_FIELD_REF'])`, `sectionId: z.string().min(1)`, `fieldId: z.string().optional()`, `message: z.string().min(1)`), and per-section `analysisGuidanceAr?: string` / `analysisGuidanceEn?: string` (`FR-001`)
- [X] T004 Update `ASSESSMENT_TYPES` to `['intake', 'weekly_checkin', 'monthly_reassessment', 'food_recall', 'symptoms']`, add `aiWebhook.n8nBaseUrlFallback` (`process.env.N8N_WEBHOOK_BASE_URL` fallback) and `aiWebhook.symptomsWebhookPath: 'nutrishift-3-symptoms-ai-analysis'`, and register `sectionTones.map` keys (`daily_indicators_notes`, `personal_and_complaint`, `anemia_symptoms`, `musculoskeletal_symptoms`, `gi_colon_health`, `kidney_urinary_health`) in `src/config/assessments.ts` (`FR-001`)
- [X] T005 Unify `AssessmentTypeSchema` in `src/modules/assessments/domain/assessment.types.ts` by importing `ASSESSMENT_TYPES` from `src/config/assessments.ts`, and add `FormAnalysisConfigSchema`, `AnalysisValidationDefectSchema`, optional `analysisGuidanceAr`/`analysisGuidanceEn` on `InternalFormSectionSchema`, optional `analysisConfig` on `InternalFormSchemaDefinitionSchema`, and optional `validationDefects` on `AssessmentAiMetaSchema` aligned with `specs/095-unified-assessment-analysis-config/contracts/unified-analysis-config.contract.ts` (`FR-001`, `FR-007`)
- [X] T006 Run `npx vitest run src/modules/assessments/domain/__tests__/analysis-config.schema.test.ts` and confirm all foundational schema tests pass cleanly before starting any user story

**Checkpoint**: Foundation ready — `US1`, `US2`, `US3`, and `US4` can proceed against unified domain contracts.

---

## Phase 3: User Story 1 — Unified Authoritative Clinical Analysis Schema (Priority: P1) 🎯 MVP

**Goal**: Declare `analysisConfig` and per-section `analysisGuidance` inside `assessment_forms.form_schema_json`, retire `nutrishift-internal-intake` across code and MariaDB, and resolve outbound n8n dispatch webhooks strictly from `formSchema.analysisConfig`.

**Independent Test**: Query MariaDB `assessment_forms` verifying 0 rows for `nutrishift-internal-intake` and valid `form_schema_json.analysisConfig` on the 3 active forms, plus unit tests proving `dispatchAiAnalysisWorkflow` resolves URLs cleanly from `analysisConfig` and fails loudly when unconfigured (`quickstart.md` Scenario 1).

### Tests for User Story 1 ⚠️

> **NOTE: Write/update these tests FIRST and verify they FAIL before editing implementation files**

- [X] T007 [P] [US1] Update `src/components/admin/patients/assessments/__tests__/assessment-view-helpers.test.ts` to replace `'nutrishift-internal-intake'` expectations and verify `SEEDED_ASSESSMENT_FORMS` contains only `['evu5SnvQzaus', 'nutrishift-food-recall-72h', 'aevNFNY2Gcus']` with valid `formSchema.analysisConfig` (`FR-002`)
- [X] T008 [P] [US1] Create failing unit test in `src/modules/assessments/application/__tests__/dispatch-ai-analysis-workflow.service.test.ts` verifying `dispatchAiAnalysisWorkflow` resolves `analysisConfig.webhookUrl ?? ${N8N_WEBHOOK_BASE_URL}/${analysisConfig.webhookPath}` dynamically from `formSchema`, forwards `analysisConfig` and `formSchemaSections` to n8n, and surfaces an explicit failure when `analysisConfig` lacks webhook routing (`FR-001`)

### Implementation for User Story 1

- [X] T009 [US1] Remove `nutrishift-internal-intake` from `SEEDED_ASSESSMENT_FORMS` and add `analysisConfig` (`schemaVersion: 'clinical_analysis_v2'`, `webhookPath: 'nutrishift-primary-intake-ai-analysis'`, `telemetryBanner: 'none'`, `strictValidation: true`, `outputStructure: ['pros', 'cons', 'suggestedActions']`) plus per-section `analysisGuidanceAr`/`analysisGuidanceEn` for `evu5SnvQzaus` in `src/config/forms/seed-catalog.ts` (`FR-001`, `FR-002`)
- [X] T010 [P] [US1] Remove the special-case `formId !== 'nutrishift-internal-intake'` branch from `resolveFormMeta` in `src/components/admin/patients/assessments/assessment-view-helpers.ts` (`FR-002`)
- [X] T011 [US1] Refactor `dispatchAiAnalysisWorkflow` in `src/modules/assessments/application/dispatch-ai-analysis-workflow.service.ts` to resolve outbound webhook URLs dynamically from `formDef.formSchema.analysisConfig` (`webhookUrl` override or `${N8N_WEBHOOK_BASE_URL}/${webhookPath}` with explicit fail-loud logging on missing config) and include `analysisConfig` and `formSchemaSections` in the outbound request body (`FR-001`)
- [X] T012 [US1] Create idempotent SQL migration `src/server/db/migrations/050-retire-internal-intake-and-sync-analysis-configs.sql` deleting `'nutrishift-internal-intake'` from `assessment_assignment_rules` and `assessment_forms` and updating `form_schema_json` for `evu5SnvQzaus` (with `analysisConfig`, per-section `analysisGuidanceAr`, and verbatim `originalQuestionAr`) as well as placeholders for `nutrishift-food-recall-72h` and `aevNFNY2Gcus` (`FR-002`)
- [X] T013 [US1] Execute `src/server/db/migrations/050-retire-internal-intake-and-sync-analysis-configs.sql` against local MariaDB (`MARIADB_PORT=3307`) and verify `assessment_forms` contains 0 `'nutrishift-internal-intake'` rows plus valid `analysisConfig` JSON, then run Vitest for `assessment-view-helpers.test.ts` and `dispatch-ai-analysis-workflow.service.test.ts`

**Checkpoint**: User Story 1 is independently functional — `nutrishift-internal-intake` is retired and outbound AI dispatch is purely schema-driven.

---

## Phase 4: User Story 2 — Full Live Parity for 72-Hour Food Recall (`nutrishift-food-recall-72h`) (Priority: P1)

**Goal**: Align `nutrishift-food-recall-72h` schema with all 12 verified Google Form questions (including `daily_indicators_notes`), remove hardcoded TypeScript synthesis/fallback functions, and upgrade live n8n workflow `P5gd4Jt1QZMCPce2` to emit canonical `sections` alongside `clinical_analysis`.

**Independent Test**: Run `FoodRecallSchemaAdapter` unit tests against 12-question payloads, trigger updated `P5gd4Jt1QZMCPce2` on live assessment `6e10913c-5487-4648-9538-46a797cf56fa`, and confirm MariaDB stores 4 canonical sections (`day_1_recall`–`day_3_recall`, `daily_indicators_notes`), `foodRecallAnalysis`, and `validationDefects: []` (`quickstart.md` Scenario 2).

### Tests for User Story 2 ⚠️

> **NOTE: Expand tests FIRST and verify they FAIL against the current adapter/UI**

- [X] T014 [P] [US2] Expand `src/modules/assessments/infrastructure/adapters/__tests__/food-recall-schema.adapter.test.ts` with 12-question Google Form payloads verifying extraction of `day_1_recall`, `day_2_recall`, `day_3_recall`, all 5 indicator fields in `daily_indicators_notes` (`waterIntake`, `matchesNormalPattern`, `digestiveSymptoms`, `dislikedFoods`, `additionalNotes`), preserved `foodRecallAnalysis` telemetry overlay, and zero leakage into `rawUnmappedQuestions` (`FR-003`, `FR-005`)

### Implementation for User Story 2

- [X] T015 [US2] Update `nutrishift-food-recall-72h` in `src/config/forms/seed-catalog.ts` and `src/server/db/migrations/050-retire-internal-intake-and-sync-analysis-configs.sql` with `analysisConfig` (`telemetryBanner: 'food_recall_macros'`, `webhookPath: 'nutrishift-72h-food-recall-analysis'`), verbatim `originalQuestionAr` across `day_1_recall`–`day_3_recall`, and the 4th section `daily_indicators_notes` containing `waterIntake` (`متوسط شرب المية على مدار اليوم تقريباً`), `matchesNormalPattern` (`هل الأيام دي بتعكس نمط أكلك الطبيعي المعتاد؟`), `digestiveSymptoms` (`هل بتعاني من أي أعراض هضمية متكررة أو حساسية من أكلات معينة؟`), `dislikedFoods` (`أكلات أو مشروبات مش بتحبها وعاوز تستبعدها تماماً من خطتك الجاية`), and `additionalNotes` (`أي ملاحظة أو استفسار إضافي حابب توصله لأخصائي التغذية بتاعك؟`) (`FR-003`)
- [X] T016 [US2] Update `FoodRecallSchemaAdapter` in `src/modules/assessments/infrastructure/adapters/food-recall-schema.adapter.ts` to populate `sections.daily_indicators_notes` with the 5 live indicator fields alongside `day_1_recall`–`day_3_recall` while preserving `sections.foodRecallAnalysis` for `src/components/admin/assessments/FoodRecallTelemetryBanner.tsx` (`FR-003`, `FR-005`)
- [X] T017 [P] [US2] Audit and confirm `ALWAYS_EXCLUDED_SECTIONS` in `src/components/admin/assessments/dynamic/DynamicFormSchemaRenderer.tsx` excludes `foodrecallanalysis` while rendering `daily_indicators_notes` and `day_1_recall`–`day_3_recall` cards cleanly (`FR-003`, `FR-005`)
- [X] T018 [US2] Remove `buildRecallDayFallbackAnalysis` and fallback synthesis branches from `src/components/admin/assessments/dynamic/resolve-section-ai-analysis.ts` so UI renders strictly from persisted `sectionAiAnalysis` (`FR-007`)
- [X] T019 [US2] Re-apply idempotent `src/server/db/migrations/050-retire-internal-intake-and-sync-analysis-configs.sql` to MariaDB and upgrade live n8n workflow `P5gd4Jt1QZMCPce2` (`n8n.mdibridge.com`) to parse all 12 Google Form questions, prompt for BOTH `clinical_analysis` telemetry and canonical `sections` (`day_1_recall`, `day_2_recall`, `day_3_recall`, `daily_indicators_notes` with `pros` / `cons` / `suggestedActions` and valid `fieldIds`), and post them back to `/api/webhooks/assessments/ai-analysis` (`FR-009`)
- [X] T020 [US2] Trigger upgraded `P5gd4Jt1QZMCPce2` against assessment `6e10913c-5487-4648-9538-46a797cf56fa`, run `npx vitest run src/modules/assessments/infrastructure/adapters/__tests__/food-recall-schema.adapter.test.ts`, and verify MariaDB `sections_json` has 4 canonical analyzed sections and `foodRecallAnalysis` (`FR-009`, `quickstart.md` Scenario 2)

**Checkpoint**: User Story 2 is independently functional — 72h Food Recall uses full live 12-question schema and canonical n8n analysis with zero TS fallback synthesis.

---

## Phase 5: User Story 3 — Full Live Parity for 3-Symptoms Screening (`aevNFNY2Gcus`) (Priority: P1)

**Goal**: Replace fabricated `symptom1..3`/`severity1..3` schema on `aevNFNY2Gcus` with its verified 5-step / 14-field live Fillout schema, align `SymptomsComplaintSchemaAdapter` while preserving `chiefComplaints`, and deploy an active n8n workflow + Drive archive folder for `aevNFNY2Gcus`.

**Independent Test**: Run `symptoms-complaint.adapter.test.ts` on 5-step conditional Fillout payloads and execute a synthetic 5-step webhook run against `nutrishift-3-symptoms-ai-analysis` verifying 2-tab Google Doc + JSON creation under `3-symptoms-complaint-G_Docs-Ai-Analysed` and canonical 5-section storage (`quickstart.md` Scenario 3).

### Tests for User Story 3 ⚠️

> **NOTE: Update test suite FIRST and verify it FAILS against the old adapter/schema**

- [X] T021 [P] [US3] Update `src/config/forms/__tests__/symptoms-complaint.adapter.test.ts` to test live 5-step Fillout `aevNFNY2Gcus` webhooks covering `personal_and_complaint`, `anemia_symptoms`, `musculoskeletal_symptoms`, conditional `gi_colon_health` (`hasGiProblems: 'نعم'` vs `'لا'`), `kidney_urinary_health`, checkbox `'لا يوجد'` filtering, and preserved `sections.chiefComplaints` overlay compatibility (`FR-004`, `FR-005`)

### Implementation for User Story 3

- [X] T022 [US3] Replace `symptom1..3`/`severity1..3` schema for `aevNFNY2Gcus` in `src/config/forms/seed-catalog.ts` and `src/server/db/migrations/050-retire-internal-intake-and-sync-analysis-configs.sql` with `analysisConfig` (`webhookPath: 'nutrishift-3-symptoms-ai-analysis'`, `telemetryBanner: 'none'`, `strictValidation: true`) and all 5 verified Fillout steps (`personal_and_complaint`: `code`, `fullName`, `email`, `phone`, `mainComplaint`; `anemia_symptoms`: `anemiaSymptoms`; `musculoskeletal_symptoms`: `muscleBonePain`; `gi_colon_health`: `hasGiProblems`, `giSymptomsChecklist`, `postMealCramps`, `urgentBowelDesire`; `kidney_urinary_health`: `hasUrinaryProblems`, `usualUrineColor`, `dysuriaPain`) with verbatim Arabic labels and options from `data-model.md` §3.2 (`FR-004`)
- [X] T023 [US3] Update `SymptomsComplaintSchemaAdapter` in `src/modules/assessments/infrastructure/adapters/symptoms-complaint.adapter.ts` to populate all 5 canonical section keys (`personal_and_complaint`, `anemia_symptoms`, `musculoskeletal_symptoms`, `gi_colon_health`, `kidney_urinary_health`) while preserving `sections.chiefComplaints` (filtering out `'لا يوجد'`) for `src/components/admin/patients/symptoms/PatientSymptomsView.tsx`, `src/components/admin/patients/symptoms/PatientSymptomsDocumentModal.tsx`, `src/modules/assessments/application/pin-patient-symptoms.action.ts`, and `src/modules/assessments/infrastructure/sync/erpnext-assessment-sync.projector.ts` (`FR-004`, `FR-005`)
- [X] T024 [US3] Re-apply idempotent `src/server/db/migrations/050-retire-internal-intake-and-sync-analysis-configs.sql` to MariaDB and create & activate `Nutrishift - 3-Symptoms Clinical AI Analysis Engine (aevNFNY2Gcus)` on `n8n.mdibridge.com` at path `nutrishift-3-symptoms-ai-analysis` outputting canonical 5-section `pros` / `cons` / `suggestedActions` with valid `fieldIds`, archiving 2-tab HTML Google Doc + JSON file into Drive folder `3-symptoms-complaint-G_Docs-Ai-Analysed` (T002), and calling back `/api/webhooks/assessments/ai-analysis` (`FR-009`)
- [X] T025 [US3] Run `npx vitest run src/config/forms/__tests__/symptoms-complaint.adapter.test.ts src/app/api/webhooks/assessments/__tests__/symptoms-complaint.webhook.test.ts` and execute a synthetic 5-step `aevNFNY2Gcus` smoke test against `nutrishift-3-symptoms-ai-analysis` confirming Drive archival, canonical 5 sections, and `chiefComplaints` generation (`FR-009`, `quickstart.md` Scenario 3)

**Checkpoint**: User Story 3 is independently functional — 3-Symptoms screening matches live Fillout fields 1:1 and runs end-to-end through n8n + Drive + Portal.

---

## Phase 6: User Story 4 — Inbound Defect Detection, UI Polish & Concurrency Safety (Priority: P1)

**Goal**: Protect clinician `doctorSectionNotes` and `'edited-by:'` AI overrides with CAS optimistic locking (`WHERE id = ? AND version = ?`), enforce `executionId` idempotency and schema defect validation on `POST /api/webhooks/assessments/ai-analysis`, delete `synthesizeFoodRecallSections`, and surface defects + section guidance in the UI.

**Independent Test**: Pass unit tests for CAS contention & validator defect codes, send an inbound webhook containing an unknown `sectionId` and invalid `fieldId`, verify `aiAnalysisMeta.validationDefects` records `UNKNOWN_SECTION` / `INVALID_FIELD_REF`, invalid refs are stripped, duplicate `executionId` is ignored, `doctorSectionNotes` stays intact, and `CollectiveSectionAnalysisPanel` renders the alert visibly (`quickstart.md` Scenario 4).

### Tests for User Story 4 ⚠️

> **NOTE: Author/update all 4 test files FIRST and verify they FAIL before editing implementation files**

- [X] T026 [P] [US4] Create failing repository concurrency test `src/modules/assessments/infrastructure/repositories/__tests__/assessment-ledger-ai-merge.test.ts` verifying `mergeSectionAiAnalysis` executes `UPDATE patient_assessments SET sections_json = ?, version = version + 1, updated_at = ? WHERE id = ? AND version = ?`, skips duplicate `aiAnalysisMeta.executionId` callbacks, preserves entries whose `model?.startsWith('edited-by:')`, preserves `doctorSectionNotes`, retries up to `3` attempts on `affectedRows === 0`, and throws `AssessmentConflictError` on retry exhaustion (`FR-006`)
- [X] T027 [P] [US4] Create failing unit test `src/modules/assessments/application/__tests__/validate-section-ai.service.test.ts` verifying `validateSectionAiAgainstFormSchema` emits `'MISSING_SECTION'`, `'UNKNOWN_SECTION'`, and `'INVALID_FIELD_REF'` (`AnalysisValidationDefect[]`) and strips non-existent `fieldIds` from `pros` / `cons` / `suggestedActions` (`FR-007`)
- [X] T028 [P] [US4] Update `src/app/api/webhooks/assessments/ai-analysis/__tests__/route.test.ts` to cover duplicate `executionId` idempotent `200` response, schema validation defect recording in `aiAnalysisMeta.validationDefects`, and absence of `synthesizeFoodRecallSections` synthesis (`FR-007`)
- [X] T029 [P] [US4] Update `src/views/admin/care/__tests__/AssessmentDetailView.test.tsx` to assert `aiAnalysisMeta.validationDefects` alert banner renders when defects exist, section `analysisGuidanceAr`/`analysisGuidanceEn` renders when supplied, and a 5-section `aevNFNY2Gcus` assessment renders numbered field chips + 2-column `Pros / Cons / Suggested Actions` (`FR-008`)

### Implementation for User Story 4

- [X] T030 [US4] Update `AssessmentRepository` port signature if needed in `src/modules/assessments/application/ports/assessment.ports.ts` and implement bounded CAS retry loop (max `3` attempts, re-reading `findById`, `executionId` duplicate skip, excluding `'edited-by:'` sections from overwrite, preserving `doctorSectionNotes`, `WHERE id = ? AND version = ?`, throwing `AssessmentConflictError` after 3 failed attempts) in `mergeSectionAiAnalysis` within `src/modules/assessments/infrastructure/repositories/assessment-ledger.repo.ts` (`FR-006`)
- [X] T031 [US4] Create `validateSectionAiAgainstFormSchema(sections, formSchema)` in `src/modules/assessments/application/validate-section-ai.service.ts` returning `{ sanitizedSections, defects }` (`ValidateSectionAiResult`) conforming to `specs/095-unified-assessment-analysis-config/contracts/unified-analysis-config.contract.ts` (`FR-007`)
- [X] T032 [US4] Delete `synthesizeFoodRecallSections` from `src/app/api/webhooks/assessments/ai-analysis/route.ts` and wire `executionId` idempotency guard, `validateSectionAiAgainstFormSchema` validation against DB `formSchema`, `validationDefects` persistence in `aiAnalysisMeta`, and audit logging (`FR-007`)
- [X] T033 [P] [US4] Add centralized Arabic & English copy strings for validation defect alerts and section `analysisGuidance` hints in `src/copy/assessments.ar.ts` and `src/copy/assessments.en.ts` (`FR-008`)
- [X] T034 [US4] Surface `aiAnalysisMeta.validationDefects` warning banner and optional section `analysisGuidanceAr`/`analysisGuidanceEn` tooltip/hint in `src/components/admin/assessments/CollectiveSectionAnalysisPanel.tsx` (`FR-008`)

**Checkpoint**: User Story 4 is independently functional — concurrent clinician edits are protected by CAS locks, duplicate n8n callbacks are idempotent, and schema defects fail loudly in both DB and UI.

---

## Phase 7: Polish & Cross-Cutting Verification

**Purpose**: End-to-end live integration checks and full automated repository gate across all stories.

- [X] T035 Run targeted module & UI test suite (`npx vitest run src/modules/assessments/ src/app/api/webhooks/assessments/ src/components/admin/assessments/ src/components/admin/patients/assessments/ src/views/admin/care/__tests__/AssessmentDetailView.test.tsx`) confirming zero failures after all story edits
- [X] T036 Execute all 4 end-to-end live integration validation checks in `specs/095-unified-assessment-analysis-config/quickstart.md` (3-form MariaDB parity, live `6e10913c` Food Recall run, synthetic `aevNFNY2Gcus` 5-step smoke test + Drive check, inbound defect/CAS preservation check)
- [ ] T037 Run full verification gate `pnpm lint && pnpm type-check && pnpm test && pnpm build` and verify zero errors or skipped assertions (Constitution Principle VII)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup: T001–T002)**: Independent — can start immediately.
- **Phase 2 (Foundational: T003–T006)**: Depends on no external resources — **BLOCKS Phase 3–6**. Run `T003` -> (`T004`, `T005`) -> `T006`.
- **Phase 3 (`US1`: T007–T013)**: Depends on Phase 2 (`T006`).
- **Phase 4 (`US2`: T014–T020)**: Depends on Phase 2 (`T006`); `T015`/`T019` merge cleanly on top of `050-retire-internal-intake-and-sync-analysis-configs.sql` created in `T012`.
- **Phase 5 (`US3`: T021–T025)**: Depends on Phase 2 (`T006`) and Drive folder `T002`; `T022`/`T024` merge cleanly onto `050-retire-internal-intake-and-sync-analysis-configs.sql`.
- **Phase 6 (`US4`: T026–T034)**: Depends on Phase 2 (`T006`); `T032` removes `synthesizeFoodRecallSections` only once `US2` (`T019`) upgrades `P5gd4Jt1QZMCPce2` to emit canonical `sections`.
- **Phase 7 (Polish: T035–T037)**: Depends on Phase 3–6 completion.

### Parallel Opportunities

- **Setup**: `T001` (env config) and `T002` (Google Drive folders) can run in parallel.
- **US1**: Test authoring (`T007`, `T008`) can run in parallel; `T010` (`assessment-view-helpers.ts`) runs in parallel with `T009`/`T011`.
- **US2 & US3 Tests**: `T014` (`food-recall-schema.adapter.test.ts`) and `T021` (`symptoms-complaint.adapter.test.ts`) touch separate files and can run in parallel once Phase 2 passes.
- **US4**: All 4 failing tests (`T026`, `T027`, `T028`, `T029`) touch distinct test files and can run in parallel; `T030`, `T031`, and `T033` modify disjoint files and can also run in parallel prior to `T032` & `T034`.

---

## Parallel Example: User Story 4

```bash
# Write all 4 US4 tests in parallel:
Task: "src/modules/assessments/infrastructure/repositories/__tests__/assessment-ledger-ai-merge.test.ts" (T026)
Task: "src/modules/assessments/application/__tests__/validate-section-ai.service.test.ts" (T027)
Task: "src/app/api/webhooks/assessments/ai-analysis/__tests__/route.test.ts" (T028)
Task: "src/views/admin/care/__tests__/AssessmentDetailView.test.tsx" (T029)

# Implement independent modules in parallel after verifying failing tests:
Task: "mergeSectionAiAnalysis CAS retry in src/modules/assessments/infrastructure/repositories/assessment-ledger.repo.ts" (T030)
Task: "validateSectionAiAgainstFormSchema in src/modules/assessments/application/validate-section-ai.service.ts" (T031)
Task: "Defect banner & guidance copy in src/copy/assessments.ar.ts and src/copy/assessments.en.ts" (T033)
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete **Phase 1 (`T001`–`T002`)** and **Phase 2 (`T003`–`T006`)**.
2. Execute **Phase 3 (`US1`: `T007`–`T013`)** to establish unified `analysisConfig`, retire `nutrishift-internal-intake`, and wire schema-driven dispatch across Portal + MariaDB.
3. Validate `US1` independently before proceeding to `US2` (`nutrishift-food-recall-72h`), `US3` (`aevNFNY2Gcus`), and `US4` (defect detector, CAS locks, UI alert).

### Incremental Delivery

1. Setup + Foundational → Core `FormAnalysisConfigSchema` and 5-value `ASSESSMENT_TYPES` ready.
2. `US1` → Schema-driven config + retirement of unused native form complete.
3. `US2` → 72h Food Recall 12-question parity + `P5gd4Jt1QZMCPce2` canonical output live.
4. `US3` → 3-Symptoms 5-step Fillout parity + new n8n workflow + Drive archive live.
5. `US4` → CAS retry concurrency safety, idempotency, defect validation, and removal of all legacy TS fallback hacks.
6. Polish (`T035`–`T037`) → Full live verification + `pnpm lint && pnpm type-check && pnpm test && pnpm build`.
