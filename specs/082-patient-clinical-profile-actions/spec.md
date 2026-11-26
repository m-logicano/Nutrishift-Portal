# Feature Specification: Patient Clinical Profile Marley Mapping & Proposed Actions Engine

**Feature Branch**: `082-patient-clinical-profile-actions`  
**Feature Number**: `082`  
**Created**: 2026-11-18  
**Status**: Ready for Implementation  
**Input**: Comprehensive Patient Clinical Profile in ERPNext Marley HMS, 100% Dynamic Assessment Form Mapping in Settings, Approval-Gated Profile Sync, Grouped Section JSON Storage, and an Admin-Configurable Clinical Action Rules Engine with Live Consultation Guidance.

---

## 1. Executive Summary & Problem Statement

Nutrishift's clinical nutrition practice collects multi-page assessments from patients (via external Fillout forms like `evu5SnvQzaus` or internal portal forms). However, three critical structural disconnects exist today:

1. **Mapping Disconnect & Data Drop in Primary Assessment**:
   - `evu5SnvQzaus.config.ts` was implemented using placeholder widget IDs (`chronic_check`, `meds_list_widget`, `fam_chronic_widget`, etc.). When real submissions arrive, **39 out of 44 questions fall into `raw_unmapped_json`**.
   - Even when a patient reports major clinical facts (e.g., kidney disease, anemia, prescription medications like `erastapex trio`, appendectomy, or severe early hunger `< 2h`), all `clinicalFlags` evaluate to `false`, and `Patient Assessment` sync fails with HTTP 417 because no `Patient Assessment Template` is seeded in Marley HMS.
2. **Double Source of Truth Anti-Pattern**:
   - Storing a separate patient profile in MariaDB alongside ERPNext `Patient` creates divergent clinical data.
   - Live ERPNext Marley HMS already provides **127 native Healthcare DocTypes** (including `Patient` standard fields, `Patient Allergy`, `Vital Signs`, and `Clinical Note`). The clinical profile must treat ERPNext Marley as the **single source of truth**, with MariaDB serving strictly for staging queues, form configs, and action rule definitions.
3. **Missing Nutrition Sections & Monolithic JSON Risk**:
   - The admin patient dossier (`PatientFullDossierCards.tsx`) displays only 4 clinical fields (`primary_healthcare_practitioner`, `blood_group`, `allergies`, `medical_history`). It lacks sections for eating behavior, food preferences, weight history, activity, and digestive health.
   - Conversely, packing all diverse nutrition answers into one single JSON blob prevents scalable component rendering and impedes selective updates.
4. **No Automated Clinical Guidance**:
   - Clinicians currently have to manually read through raw questions to deduce protocols. When a patient presents with IBS, allergies, early postprandial hunger (`< 2h`), or underweight/obesity, the system does not dynamically surface clinical guidance actions (e.g. Low-FODMAP diet, allergen exclusion, high-volume/low-calorie foods, calorie-dense foods).

This feature solves all four problems cleanly and scalably.

---

## 2. User Scenarios & Testing *(mandatory)*

### User Story 1 - Real Fillout Widget Mapping & Complete Ingestion (Priority: P1) 🎯 MVP

As the clinical platform ingest engine,  
I want incoming Fillout `evu5SnvQzaus` submissions to map 100% of questions into structured clinical sections via database-backed form mapping configurations,  
So that no clinical answers drop into `raw_unmapped_json` and clinical flags (chronic diseases, medications, allergies, early hunger) evaluate accurately.

**Independent Test**:
- Submit simulated webhook payload matching live `evu5SnvQzaus` structure (with `2CgWh8WAvuZ3BFjkSci4JT`, `cCaFSQEphjXGQyd25wHcek`, `uh8AJE4VTHXBFfKkCVbCMF`, `woHVFpKp6na7H5Ft1U24HB`).
- Verify `raw_unmapped_json` length is `0`.
- Verify `clinicalFlags.hasMedications === true`, `clinicalFlags.hasChronicDiseases === true`, and sections (`medicalHistory`, `dietaryHabits`, `eatingBehavior`, `foodPreferences`, `obesityActivity`, `familyHistory`) are fully populated.

---

### User Story 2 - ERPNext Marley Single Source of Truth & Grouped Section JSONs (Priority: P1) 🎯 MVP

As a clinic dietitian and EHR administrator,  
I want clinical patient data stored directly in ERPNext `Patient` using native standard fields plus dedicated, grouped custom JSON fields (`custom_eating_behavior_json`, `custom_dietary_preferences_json`, `custom_weight_history_json`, `custom_lifestyle_activity_json`, `custom_family_clinical_history_json`, `custom_extra_clinical_fields_json`) and core custom tags (`custom_clinical_condition_tags`, `custom_early_hunger_flag`, `custom_target_weight_kg`),  
So that ERPNext Marley Desk and the Portal share a single, crash-proof source of truth without double storage.

**Independent Test**:
- Inspect an updated patient record on ERPNext Marley HMS.
- Verify native standard fields (`medical_history`, `medication`, `allergies`, `surgical_history`, `tobacco_current_use`, `occupation`, `other_risk_factors`) are populated with clean text summaries.
- Verify each grouped section JSON is valid, isolated, and readable on `PatientDoc`.
- Verify MariaDB does NOT maintain a duplicate patient profile table.

---

### User Story 3 - Approval-Gated Profile Sync with Preview Diff (Priority: P1) 🎯 MVP

As a clinical dietitian reviewing an assessment in `/admin/online-care/assessments/[id]`,  
I want incoming assessments to remain staged without touching the patient's active profile until I review the proposed profile changes in a Before/After diff and click "Approve",  
So that unverified or conflicting client inputs do not overwrite medical records automatically.

**Independent Test**:
- Ingest an assessment for `PAT-2026-00008` with new allergies and new medications.
- Open `/admin/patients/PAT-2026-00008`: verify existing profile is unchanged.
- Open `/admin/online-care/assessments/[id]`: observe "Proposed Profile Updates Diff" card showing existing vs incoming values.
- Click "Approve Assessment": verify assessment transitions to `Approved`, `Patient` record in ERPNext Marley is atomically updated, and audit log records `APPROVE_AND_SYNC_PATIENT_PROFILE`.

---

### User Story 4 - Admin Clinical Action Rules Engine in Assessment Settings (Priority: P2)

As a clinic administrator or lead dietitian,  
I want an administrative management view in `/admin/settings/assessments/clinical-actions` to create, toggle, and edit condition-to-action rules,  
So that the clinic can configure guidelines (e.g. IBS → Low-FODMAP, Early hunger <2h → High-volume diet) without modifying application code.

**Independent Test**:
- Navigate to `/admin/settings/assessments/clinical-actions`.
- Create a new rule: Condition `eating_behavior.early_hunger === 'yes'`, Action Type `dietary_protocol`, Title `High-Volume Low-Caloric-Density Protocol`, Description `Patient experiences early hunger (<2 hours after meals). Prescribe volumetric foods: high fiber, green leafy salads, lean proteins, broths, and low-GI carbohydrates to promote satiety.`.
- Toggle active/inactive, verify persistence in MariaDB `clinical_action_rules`.

---

### User Story 5 - Live Consultation Guidance Panel in Medical Dossier (Priority: P2)

As a dietitian conducting a consultation on `/admin/patients/[id]`,  
I want the `البيانات الطبية` tab to display an active "Proposed Clinical Actions" guidance strip evaluated in real-time from the patient's verified profile, allergies, and vitals,  
So that I receive instant, actionable nutritional guidelines tailored to their exact condition.

**Independent Test**:
- Open patient `PAT-2026-00008` (reports kidney disease, anemia, early hunger `< 2h`, BMI `44.9`).
- Switch to `البيانات الطبية` tab.
- Observe Guidance Panel rendering cards:
  1. Early Hunger Alert: High-volumetric food protocol.
  2. Severe Obesity Class III: Calorie deficit target + non-strenuous physical activity.
  3. Chronic Conditions Notice: Renal consideration + iron-rich meal planning.
- Verify actions are marked as clinical advisory guidance.

---

### User Story 6 - Backfill of Staged Submissions (Priority: P2)

As an operations engineer,  
I want a safe backfill utility to re-parse the 3 existing assessment submissions in `patient_assessments` using the updated mapping schema and populate their sections cleanly,  
So that historical submissions gain the benefits of full field extraction without needing patients to re-submit.

**Independent Test**:
- Run backfill script / action against `89a2a7ab-3213-4f02-9acf-82694f244def`.
- Verify `unmappedCount` drops from 39 to 0.
- Verify `sections` contains valid `dietaryHabits`, `eatingBehavior`, `foodPreferences`, `obesityActivity`, `medicalHistory`.

---

## 3. Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST update `evu5SnvQzaus.config.ts` and the `assessment_forms` catalog with real Fillout widget IDs matching all 44 live questions.
- **FR-002**: System MUST seed an ERPNext `Patient Assessment Template` named `Nutrition Assessment Template` on live ERPNext Marley HMS so that `Patient Assessment` records sync cleanly without HTTP 417 errors.
- **FR-003**: System MUST store clinical patient profile data directly in ERPNext `Patient` without creating a duplicate patient profile table in MariaDB.
- **FR-004**: System MUST provision a small, curated set of custom fields on ERPNext `Patient` via an idempotent setup script:
  - `custom_clinical_condition_tags` (Small Text / Data)
  - `custom_target_weight_kg` (Float)
  - `custom_early_hunger_flag` (Check)
  - `custom_eating_behavior_json` (Long Text / JSON)
  - `custom_dietary_preferences_json` (Long Text / JSON)
  - `custom_weight_history_json` (Long Text / JSON)
  - `custom_lifestyle_activity_json` (Long Text / JSON)
  - `custom_family_clinical_history_json` (Long Text / JSON)
  - `custom_extra_clinical_fields_json` (Long Text / JSON)
- **FR-005**: System MUST sync standard EHR fields directly to native Marley `Patient` fields (`medical_history`, `medication`, `allergies`, `surgical_history`, `tobacco_current_use`, `occupation`, `other_risk_factors`).
- **FR-006**: Submissions from assessment forms MUST remain staged in `patient_assessments` and MUST NOT mutate the `Patient` profile automatically upon ingestion.
- **FR-007**: When a dietitian approves an assessment on `/admin/online-care/assessments/[id]`, the system MUST display a Before vs After profile preview diff and apply the approved updates atomically to ERPNext `Patient`.
- **FR-008**: System MUST create a MariaDB table `clinical_action_rules` to store admin-configurable clinical guidance rules.
- **FR-009**: System MUST provide an admin management view at `/admin/settings/assessments/clinical-actions` allowing authorized staff (`admin:settings:general`) to create, edit, toggle, and reorder clinical action rules.
- **FR-010**: System MUST seed initial baseline clinical action rules:
  1. *Early Hunger (< 2h)*: High-volume, low-caloric density foods.
  2. *Underweight (BMI < 18.5)*: High-caloric density, low-volume foods.
  3. *Irritable Bowel Syndrome (IBS)*: Low-FODMAP diet protocol.
  4. *Active Allergies*: Strict exclusion of diagnosed allergens and contaminated food items.
  5. *Emotional Eating*: Behavioral cognitive nutrition strategies and stress snacking replacements.
  6. *Sedentary Lifestyle*: Gradual NEAT (Non-Exercise Activity Thermogenesis) elevation.
- **FR-011**: The `البيانات الطبية` tab in `PatientFullDossierCards.tsx` MUST render structured section cards for Eating Behavior, Dietary Habits, Food Preferences, Weight History, and Lifestyle Activity, alongside a live "Proposed Clinical Actions" guidance strip.
- **FR-012**: System MUST provide an idempotent backfill procedure to re-parse existing `patient_assessments` rows using updated mapping schemas.

---

## 4. Success Criteria *(mandatory)*

- **SC-001**: 100% of questions in form `evu5SnvQzaus` map to structured clinical sections with `unmappedCount = 0`.
- **SC-002**: Zero double source of truth: all patient profile data is read directly from ERPNext Marley HMS.
- **SC-003**: 100% of profile mutations are approval-gated: an unapproved assessment never updates `Patient`.
- **SC-004**: ERPNext sync executes cleanly with zero HTTP 417 errors across `Patient`, `Vital Signs`, and `Patient Assessment`.
- **SC-005**: Clinical action rules evaluate deterministically against patient data in under 50ms during patient chart render.
- **SC-006**: Verification gate passes completely: `pnpm lint && pnpm type-check && pnpm test && pnpm build`.
