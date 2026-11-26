# Feature Specification: DB-Schema-Driven Assessment Viewing & Field Resolution Fix

**Feature Branch**: `094-db-schema-driven-assessment-viewing`  
**Created**: 2026-11-25  
**Status**: Ready for Planning  
**Related Spec**: `specs/091-schema-driven-assessment-rendering/spec.md`  
**Input**: Chat investigation & revised plan for `/admin/online-care/assessments/cf5f2f08-fac2-4978-a616-0f592da3bcb7` and assessment viewing across the portal.

---

## Background & Problem Statement

Opening an assessment detail page such as `/admin/online-care/assessments/cf5f2f08-fac2-4978-a616-0f592da3bcb7` (`evu5SnvQzaus`) exhibits multiple failures rooted in incomplete database schemas, broken field value resolution, and hardcoded fallbacks:

1. **Arabic key normalization collision in `resolveFieldValue`**:  
   `normalizeKey` strips all non-ASCII characters (`[^a-z0-9]`). Arabic field labels (`field.labelAr`) and Arabic `rawUnmappedQuestions` titles both normalize to `""`, causing `"" === ""` to match `rawUnmappedQuestions[0]` (`"كم مرة أسبوعيًا؟"`, value `2`) for every unresolved field (`الاسم الكامل: 2`, `الهاتف: 2`, `السن: 2`, `الوزن الحالي: 2`, `الطول: 2`).
2. **Section key & vitals/identity resolution gaps**:  
   - `assessment_forms.form_schema_json` uses snake_case section IDs (`personal_history`, `obesity_activity`, etc.), while `patient_assessments.sections_json` stores camelCase section keys (`personalHistory`, `eatingBehavior`, `lifestyleActivity`, `weightHistory`, `medicalHistory`, `foodPreferences`, `familyHistory`) or nested wrappers (`internalAnswers`, `genericQA`).
   - Quantitative vitals (`weightKg`, `heightCm`, `bmi`, `age`, `gender`) and submitted identity (`patientNameSubmitted`, `patientPhoneSubmitted`, `patientEmailSubmitted`) live in `vitals_json` and top-level ledger columns rather than `sections_json.obesityActivity`, so fields like `currentWeightKg` and `currentHeightCm` cannot resolve from `sections_json` alone.
3. **Truncated & out-of-sync `assessment_forms.form_schema_json` in MariaDB**:  
   - Migration `045` overwrote `evu5SnvQzaus.form_schema_json` with only 2 sections (5 fields), hiding 6 other populated sections actually stored in `cf5f2f08-fac2-4978-a616-0f592da3bcb7` (`eatingBehavior`, `lifestyleActivity`, `weightHistory`, `medicalHistory`, `foodPreferences`, `familyHistory`).
   - `aevNFNY2Gcus` in DB has `{ schemaVersion: "symptoms_complaint_v1", maxComplaints: 3 }` without a `sections` array.
   - `SEEDED_ASSESSMENT_FORMS` for `evu5SnvQzaus` also mismatches the field keys produced by `evu5SnvQzausConfig.mappings`.
4. **Hardcoded fallbacks in assessment viewing**:  
   - `/admin/online-care/assessments/[id]/page.tsx` falls back to hardcoded `SEEDED_ASSESSMENT_FORMS` and `getDefaultFieldIcons()`, and `AssessmentDetailView.tsx` falls back to 6 hardcoded legacy section cards (`PersonalHistoryCard`, `ObesityActivityCard`, etc.).
   - `PatientAssessmentsPanel` (`assessment-view-helpers.ts` and `PatientAssessmentsCardsView.tsx`) resolves form titles/badges exclusively from hardcoded `SEEDED_ASSESSMENT_FORMS` and renders raw JSON section keys when expanded.
   - `DynamicFormFieldItem.tsx` hardcodes `'نعم' : 'لا'` for booleans ignoring `locale`, and applies `truncate font-mono` to non-numeric Arabic text answers.

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Accurate DB-Schema-Driven Assessment Detail Rendering (Priority: P1)

As a clinical dietitian viewing `/admin/online-care/assessments/[id]` (e.g., `cf5f2f08-fac2-4978-a616-0f592da3bcb7`),  
I want every section and field defined in `assessment_forms.form_schema_json` in MariaDB to render with its exact submitted values (including vitals, camelCase/snake_case sections, and internal/external answers),  
So that patient values are never corrupted by key-normalization collisions or hidden by truncated schemas.

**Independent Test**: Load `/admin/online-care/assessments/cf5f2f08-fac2-4978-a616-0f592da3bcb7` and verify:
- `الاسم الكامل` shows `ندى العيانة`, `الهاتف` shows `+201068181426`, `الوزن الحالي (كجم)` shows `59`, `الطول (سم)` shows `164` (never `2`).
- All 8 clinical sections from `evu5SnvQzaus.form_schema_json` render with their recorded values (`eatingBehavior`, `lifestyleActivity`, `weightHistory`, `medicalHistory`, `foodPreferences`, `familyHistory`, etc.).
- Unmapped questions (`"كم مرة أسبوعيًا؟"`, `"هل حالتك النفسية بتاثر على الاكل ؟"`, `"طبيعة الامراض"`) appear only in `AssessmentUnmappedAnswersCard` without leaking into schema fields.

### User Story 2 - Eliminate Hardcoded Assessment Schema & Card Fallbacks (Priority: P1)

As a system administrator managing forms in `/admin/settings/assessments/forms`,  
I want assessment viewing pages to rely strictly on the database form catalog (`assessment_forms`) rather than hardcoded `SEEDED_ASSESSMENT_FORMS`, `getDefaultFieldIcons()`, or the 6 hardcoded legacy intake cards,  
So that schema edits in the database immediately govern how assessments are displayed, and missing schemas fail loudly while still preserving any stored `sections_json` answers.

**Independent Test**:
1. Render `AssessmentDetailView` when `formDef` has a custom DB `formSchema`: only DB sections and icons are used.
2. Render `AssessmentDetailView` when `formDef` or `formSchema.sections` is absent from DB: no hardcoded 6 intake cards appear; an explicit schema-missing notice surfaces and any populated `sections_json` entries render dynamically.

### User Story 3 - Patient Dossier Assessment Views Honor DB Form Catalog (Priority: P2)

As a clinician reviewing a patient's assessments inside `/admin/patients/[id]?section=assessments`,  
I want form titles, platform badges, and expanded answer previews to use the DB `assessment_forms` catalog rather than hardcoded `SEEDED_ASSESSMENT_FORMS`,  
So that custom or updated DB forms display their real titles and readable section labels consistently.

**Independent Test**: Pass a DB form catalog map containing a custom/updated form title into `PatientAssessmentsPanel` / `resolveFormMeta` and verify the DB title overrides any static defaults.

---

## Edge Cases

- **Arabic / Unicode field labels vs `rawUnmappedQuestions`**: Empty normalized strings (`""`) MUST never match each other.
- **Numeric `0` values**: Values equal to `0` must render `"0"`, never `—`.
- **Boolean values**: Must localize via `locale` (`Yes`/`No` for `en`, `نعم`/`لا` for `ar`).
- **Long Arabic text / array values**: Must wrap cleanly (`break-words`) without `truncate` clipping or forced `font-mono` (reserve `font-mono` for numeric/code/phone values).
- **Admin-customized DB schemas**: Reseed (`seedIgnore`) MUST NOT overwrite existing non-null `form_schema_json` rows in MariaDB; schema fixes for `evu5SnvQzaus` and `aevNFNY2Gcus` run via an explicit SQL migration (`047`) preserving `url_params_json`, `prefillBindings`, `prefillSource`, and `urlParamKey`.
- **Extra populated `sections_json` keys**: Any non-empty section object in `sections_json` that is not covered by `form_schema_json.sections` (excluding internal metadata keys like `foodRecallAnalysis`, `chiefComplaints`, `rawSanitizationRepairs`) must still be rendered dynamically so no patient data is silently hidden.

---

## Functional Requirements

- **FR-001**: `resolveFieldValue` MUST normalize keys using Unicode letters/digits (`[\p{L}\p{N}]` + Arabic character normalization) and MUST NOT match when either normalized key is empty.
- **FR-002**: `resolveFieldValue` MUST resolve section objects regardless of `snake_case` vs `camelCase` naming (`personal_history` ↔ `personalHistory`), and fall back cleanly to `internalAnswers`, `genericQA`, `vitals` (`weightKg`, `heightCm`, `bmi`, `age`, `gender`), and submitted patient metadata (`patientNameSubmitted`, `patientPhoneSubmitted`, `patientEmailSubmitted`).
- **FR-003**: `/admin/online-care/assessments/[id]/page.tsx` MUST read `formDef` and field icons strictly from DB `assessmentFormCatalogRepository` (no `SEEDED_ASSESSMENT_FORMS` or `getDefaultFieldIcons()` fallback).
- **FR-004**: `AssessmentDetailView` MUST NOT fall back to the 6 hardcoded legacy section cards (`PersonalHistoryCard`, etc.); when DB `formSchema.sections` is missing/empty, it MUST display an explicit DB-schema-missing notice and dynamically render any populated `sections_json` data.
- **FR-005**: Migration `047-sync-assessment-form-schemas.sql` MUST update `evu5SnvQzaus` and `aevNFNY2Gcus` `form_schema_json` in MariaDB to match the complete sections/fields collected by their adapters while preserving all URL prefill metadata (`prefillBindings`, `prefillSource`, `urlParamKey`), and `seed-catalog.ts` MUST stay synchronized with it.
- **FR-006**: `assessmentFormCatalogRepository.seedIgnore()` MUST preserve existing non-null `form_schema_json` values (`COALESCE(form_schema_json, VALUES(form_schema_json))`).
- **FR-007**: `PatientAssessmentsPanel` and `assessment-view-helpers.ts` MUST accept DB form catalog definitions so form titles/badges and expanded answers reflect DB `assessment_forms` rather than hardcoded `SEEDED_ASSESSMENT_FORMS`.
- **FR-008**: `DynamicFormFieldItem` MUST localize booleans (`ar`/`en`) and apply `font-mono` only to numeric/phone/code values while allowing text answers to wrap cleanly.

---

## Success Criteria

- **SC-001**: `resolveFieldValue` unit tests prove Arabic labels never collide on `""`, camelCase/snake_case sections resolve, `vitals` resolve into schema fields, and `0` renders accurately.
- **SC-002**: `AssessmentDetailView` unit tests verify DB-schema-only rendering, extra-section rendering, and explicit notice + dynamic fallback when DB schema is absent (zero hardcoded 6-card rendering).
- **SC-003**: MariaDB `assessment_forms` contains complete schemas for `evu5SnvQzaus` (8 sections) and `aevNFNY2Gcus` after migration `047`.
- **SC-004**: Full verification gate passes: `pnpm lint && pnpm type-check && pnpm test && pnpm build`.
