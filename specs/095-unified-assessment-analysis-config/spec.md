# Feature Specification: Unified Schema-Driven Analysis Architecture (`analysisConfig`)

**Feature Branch**: `095-unified-assessment-analysis-config`  
**Created**: 2026-11-26  
**Status**: Planned  
**Input**: Approach A (`analysisConfig` + per-section `analysisGuidance` in `assessment_forms.form_schema_json`), retirement of `nutrishift-internal-intake`, removal of hardcoded synthesis fallbacks, inbound schema defect detection, and full workflow/schema parity for `nutrishift-food-recall-72h` and `aevNFNY2Gcus`.

---

## User Scenarios & Testing

### User Story 1 — Unified Authoritative Clinical Analysis Schema (Priority: P1)
As a clinic administrator or developer, I want each active assessment form (`evu5SnvQzaus`, `nutrishift-food-recall-72h`, `aevNFNY2Gcus`) to declare its `analysisConfig` (webhook routing, telemetry overlay, validation strictness) and per-section `analysisGuidance` inside `assessment_forms.form_schema_json` so both AI prompts and clinicians share one clinical structure without hardcoded per-form branches in code.

**Acceptance Scenarios**:
1. **Given** `assessment_forms` in MariaDB, **When** migration `050` runs, **Then** `nutrishift-internal-intake` is retired (`0` rows), and only the 3 active forms exist with valid `analysisConfig` and verbatim `originalQuestionAr` labels.
2. **Given** `dispatchAiAnalysisWorkflow`, **When** a submission arrives for any configured form, **Then** it resolves the target n8n URL from `formSchema.analysisConfig` (`webhookUrl ?? ${N8N_WEBHOOK_BASE_URL}/${webhookPath}`) and forwards `analysisConfig` + `formSchemaSections`.

### User Story 2 — Full Live Parity for 72-Hour Food Recall (`nutrishift-food-recall-72h`) (Priority: P1)
As a dietitian, I want all 12 live Google Form questions (`1ly3BoekCJ9OmoGIP6yIbAsJVxkYAqrOauy4-y77s02w`) — including the 3 day recall logs and 5 lifestyle/hydration indicators — mapped cleanly to schema cards and analyzed by `P5gd4Jt1QZMCPce2` in canonical `Pros / Cons / Suggested Actions` format with valid `fieldIds`.

**Acceptance Scenarios**:
1. **Given** a 12-question Google Forms submission, **When** `FoodRecallSchemaAdapter` runs, **Then** it populates `sections.foodRecallAnalysis` (for `FoodRecallTelemetryBanner`) **and** `sections.daily_indicators_notes` (`waterIntake`, `matchesNormalPattern`, `digestiveSymptoms`, `dislikedFoods`, `additionalNotes`).
2. **Given** an updated `P5gd4Jt1QZMCPce2` callback, **When** received at `POST /api/webhooks/assessments/ai-analysis`, **Then** `sections.day_1_recall`, `day_2_recall`, `day_3_recall`, and `daily_indicators_notes` persist canonically with zero reliance on hardcoded `synthesizeFoodRecallSections` or `buildRecallDayFallbackAnalysis`.

### User Story 3 — Full Live Parity for 3-Symptoms Screening (`aevNFNY2Gcus`) (Priority: P1)
As a clinician, I want `aevNFNY2Gcus` (`3-symtoms diesease screening form-EG`) to reflect its actual 5 Fillout steps and 14 live questions (`personal_and_complaint`, `anemia_symptoms`, `musculoskeletal_symptoms`, `gi_colon_health`, `kidney_urinary_health`) and run through a dedicated active n8n AI workflow archiving to Google Drive and posting canonical analysis back to the portal.

**Acceptance Scenarios**:
1. **Given** a live 5-step Fillout `aevNFNY2Gcus` webhook payload (including conditional GI answers and checkbox arrays with `'لا يوجد'`), **When** `SymptomsComplaintSchemaAdapter` extracts sections, **Then** all 5 canonical section objects populate for UI rendering while preserving `sections.chiefComplaints` for Patient Dossier, Pin Symptoms, and ERPNext sync.
2. **Given** an `aevNFNY2Gcus` submission, **When** dispatched to the new `Nutrishift - 3-Symptoms Clinical AI Analysis Engine (aevNFNY2Gcus)` workflow, **Then** it archives a 2-tab Google Doc + JSON file under `3-symptoms-complaint-G_Docs-Ai-Analysed` and persists canonical 5-section `Pros / Cons / Suggested Actions` in MariaDB.

### User Story 4 — Inbound Defect Detection & Concurrency Safety (Priority: P1)
As a system maintainer, I want `POST /api/webhooks/assessments/ai-analysis` and `mergeSectionAiAnalysis` to detect schema drift loudly, stay idempotent across duplicate `executionId` callbacks, and protect clinician `doctorSectionNotes` edits with optimistic-lock CAS retries.

---

## Functional Requirements

- **FR-001**: Define `FormAnalysisConfigSchema` and per-section `analysisGuidanceAr`/`analysisGuidanceEn` in [assessment.types.ts](file:///c:/wamp64/www/Nutrishift-Portal/src/modules/assessments/domain/assessment.types.ts), plus unify `ASSESSMENT_TYPES` in [assessments.ts](file:///c:/wamp64/www/Nutrishift-Portal/src/config/assessments.ts).
- **FR-002**: Retire `nutrishift-internal-intake` from [seed-catalog.ts](file:///c:/wamp64/www/Nutrishift-Portal/src/config/forms/seed-catalog.ts), [assessment-view-helpers.ts](file:///c:/wamp64/www/Nutrishift-Portal/src/components/admin/patients/assessments/assessment-view-helpers.ts), and MariaDB via migration `050`.
- **FR-003**: Update `nutrishift-food-recall-72h` schema with 4 sections (`day_1_recall`, `day_2_recall`, `day_3_recall`, `daily_indicators_notes`), verbatim `originalQuestionAr`, and `analysisConfig`.
- **FR-004**: Update `aevNFNY2Gcus` schema with its 5 verified live Fillout sections (`personal_and_complaint`, `anemia_symptoms`, `musculoskeletal_symptoms`, `gi_colon_health`, `kidney_urinary_health`), 14 verbatim fields/options, and `analysisConfig`.
- **FR-005**: Preserve `chiefComplaints` and `foodRecallAnalysis` domain overlays in adapters while populating canonical schema section keys.
- **FR-006**: Guard `mergeSectionAiAnalysis` with CAS optimistic locking (`WHERE id = ? AND version = ?`) and bounded retry so clinician `doctorSectionNotes` and human-edited AI sections (`model` starting with `'edited-by:'`) are never overwritten.
- **FR-007**: Validate inbound AI `sections` and `fieldIds` against DB `formSchema` (`validateSectionAiAgainstFormSchema`), strip invalid references, enforce `executionId` idempotency, persist `validationDefects` in `aiAnalysisMeta`, and remove `synthesizeFoodRecallSections` / `buildRecallDayFallbackAnalysis`.
- **FR-008**: Surface `validationDefects` and optional section `analysisGuidanceAr` in `CollectiveSectionAnalysisPanel`.
- **FR-009**: Upgrade `P5gd4Jt1QZMCPce2` to emit canonical `sections` alongside `clinical_analysis`, and create/activate `Nutrishift - 3-Symptoms Clinical AI Analysis Engine (aevNFNY2Gcus)` + Drive folders under `1GYovA23YX_5zEU53w8_xFziksMJXv792`.
