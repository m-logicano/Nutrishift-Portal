# Phase 0 Research: DB-Schema-Driven Assessment Viewing & Field Resolution Fix

**Feature**: `094-db-schema-driven-assessment-viewing`  
**Date**: 2026-11-25  
**Status**: Completed

---

## Technical Context & Decisions

### Decision 1: Root Cause of Repeated `2` Values on `cf5f2f08-fac2-4978-a616-0f592da3bcb7`

- **Finding**:
  - In `src/components/admin/assessments/dynamic/resolve-field-value.ts`, `normalizeKey(str)` strips every character outside `[a-z0-9]`.
  - For Arabic labels (`field.labelAr`, e.g., `'الاسم الكامل'`) and Arabic `rawUnmappedQuestions` titles (`'كم مرة أسبوعيًا؟'`), `normalizeKey(...)` returns `""` (empty string).
  - Because `sections_json` stores camelCase keys (`personalHistory`, `obesityActivity`) while DB `form_schema_json` uses snake_case (`personal_history`, `obesity_activity`), step 1 (`sectionsData[sectionId]`) misses, and step 6 evaluates `"" === ""` (`true`), binding every unresolved field to `rawUnmappedQuestions[0]` (whose value is `2`).
- **Decision**:
  - Replace ASCII-only `normalizeKey` with Unicode-aware normalization (`[\p{L}\p{N}]` with `/gu`) combined with Arabic orthographic folding (`[أإآ]` → `ا`, `ة` → `ه`, `ى` → `ي`, stripping diacritics `[\u064B-\u065F\u0670]`).
  - Guard every normalized comparison so empty normalized strings (`norm === ''`) never match.
- **Alternatives Considered**:
  - *Removing `rawUnmappedQuestions` matching*: Rejected because custom forms relying on `GenericQaSchemaAdapter` or unmapped Fillout IDs may validly match schema fields by exact/normalized title when non-empty.

---

### Decision 2: Complete Resolution Pipeline Across `sections_json`, `vitals`, Identity, and Nested Wrappers

- **Finding**:
  - `FilloutEvu5SnvQzausAdapter` writes camelCase section objects (`personalHistory`, `eatingBehavior`, `foodPreferences`, `weightHistory`, `lifestyleActivity`, `medicalHistory`, `familyHistory`).
  - `vitals-extractor.ts` extracts `weightKg` and `heightCm` into `vitals_json` rather than `sections_json.obesityActivity`, leaving `sections_json.obesityActivity` empty (`{}`) on `cf5f2f08-fac2-4978-a616-0f592da3bcb7`.
  - `submitInternalAssessmentAction` stores answers under `sections: { internalAnswers: answers }`.
  - `GoogleFormsSchemaAdapter` and `SymptomsComplaintSchemaAdapter` also populate `generalQuestions` / `genericQA`.
- **Decision**:
  - Resolve section objects by normalized section ID (`personal_history` ↔ `personalHistory`) first, then search `internalAnswers` and `genericQA` / `generalQuestions` by field ID/normalized key, then resolve `vitals` (`weightKg`, `heightCm`, `bmi`, `age`, `gender`) and submitted identity (`patientNameSubmitted`, `patientPhoneSubmitted`, `patientEmailSubmitted`) via `field.prefillSource` or canonical field-key aliases (`currentWeightKg`/`weight` → `vitals.weightKg`, `currentHeightCm`/`height` → `vitals.heightCm`), and finally search `rawUnmappedQuestions` (only when normalized keys are non-empty).
  - Treat `0` and `false` as valid present values (`value !== undefined && value !== null && value !== ''`).
- **Alternatives Considered**:
  - *Mutating stored `sections_json` rows in MariaDB to duplicate vitals*: Rejected because `vitals_json` is already the canonical column for extracted vitals and duplicating data across historical rows creates drift.

---

### Decision 3: MariaDB `assessment_forms.form_schema_json` Synchronization Without Clobbering Admin Edits

- **Finding**:
  - Migration `045-update-assessment-form-url-params.sql` overwrote `evu5SnvQzaus.form_schema_json` in MariaDB with only 2 sections (`personal_history` with 3 fields, `obesity_activity` with 2 fields), hiding 6 other populated sections actually stored in `patient_assessments.sections_json`.
  - Migration `042-seed-3-symptoms-complaint-form-and-rules.sql` seeded `aevNFNY2Gcus` with `{ schemaVersion: "symptoms_complaint_v1", maxComplaints: 3 }` and no `sections` array.
  - `SEEDED_ASSESSMENT_FORMS` in `src/config/forms/seed-catalog.ts` also omitted `eating_behavior`, `lifestyle_activity`, and `weight_history` and used field IDs inconsistent with `src/config/forms/evu5SnvQzaus.config.ts`.
- **Decision**:
  - Create migration `047-sync-assessment-form-schemas.sql` to update `evu5SnvQzaus` (all 8 sections matching `evu5SnvQzausConfig.mappings` + `vitals`, preserving `prefillBindings`, `prefillSource`, `urlParamKey`, and `url_params_json`) and `aevNFNY2Gcus` (`chief_complaints` section).
  - Keep `SEEDED_ASSESSMENT_FORMS` in `src/config/forms/seed-catalog.ts` synchronized for fresh bootstrap installs.
  - Update `assessmentFormCatalogRepository.seedIgnore()` to use `form_schema_json = COALESCE(form_schema_json, VALUES(form_schema_json))` so re-seeding populates NULL schemas without overwriting admin-edited schemas in MariaDB.
- **Alternatives Considered**:
  - *Making `seedIgnore()` unconditionally overwrite `form_schema_json`*: Rejected because admin UI messaging guarantees custom form edits are preserved on reseed.

---

### Decision 4: Eliminating Hardcoded Schema, Icon, and Legacy Card Fallbacks

- **Finding**:
  - `src/app/admin/online-care/assessments/[id]/page.tsx` falls back to `SEEDED_ASSESSMENT_FORMS` and `getDefaultFieldIcons()` (which imports `SEEDED_ASSESSMENT_FORMS`).
  - `src/views/admin/care/AssessmentDetailView.tsx` falls back to 6 hardcoded static cards (`PersonalHistoryCard`, `ObesityActivityCard`, `MedicalHistoryCard`, `FoodPreferencesCard`, `DietaryHabitsCard`, `FamilyHistoryCard`) whenever `schemaSections` is empty.
  - `src/components/admin/patients/assessments/assessment-view-helpers.ts` (`resolveFormMeta` / `resolveAssessmentTitle`) resolves titles/badges exclusively from hardcoded `SEEDED_ASSESSMENT_FORMS`.
- **Decision**:
  - Remove `SEEDED_ASSESSMENT_FORMS` and `getDefaultFieldIcons()` fallbacks from `src/app/admin/online-care/assessments/[id]/page.tsx`; derive `formTitle`, `schemaSections`, and `fieldIcons` strictly from the DB `AssessmentFormDefinition`.
  - When DB `formDef` or `formSchema.sections` is missing/empty, surface an explicit DB-schema-missing notice in `AssessmentDetailView` (Constitution Principle I: Fail Loud) and dynamically render cards for any actually populated `sections_json` entries instead of the 6 hardcoded intake cards.
  - When DB `formSchema.sections` is present, also render any extra non-empty `sections_json` entries not covered by `formSchema.sections` in an overflow dynamic section so partial schemas never hide submitted patient data.
  - Extend `assessment-view-helpers.ts` and `PatientAssessmentsPanel` to accept DB form catalog metadata (`Record<string, AssessmentFormDefinition>`) so `/admin/patients/[id]?section=assessments` also resolves titles/badges from DB.
  - Fix `DynamicFormFieldItem.tsx` to localize boolean values (`Yes`/`No` vs `نعم`/`لا`) and restrict `font-mono` / `truncate` so multi-word Arabic answers wrap legibly.
- **Alternatives Considered**:
  - *Keeping the 6 hardcoded intake cards as a fallback*: Rejected because it violates Constitution Principles I & II and shows irrelevant empty dashes for non-intake or unconfigured forms.
