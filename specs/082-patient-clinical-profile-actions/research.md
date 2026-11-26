# Research & Technical Decisions: Patient Clinical Profile Marley Mapping & Proposed Actions

**Feature**: `082-patient-clinical-profile-actions`  
**Date**: 2026-11-18  
**Status**: Completed (Phase 0)

---

## 1. Architectural Decisions & Resolutions

### Decision 1: ERPNext Marley HMS as the Single Source of Truth for Patient Clinical Data
- **Problem**: Earlier features fell into the trap of maintaining a second `patient_clinical_profiles` table in MariaDB. This created a dual source of truth where updates in ERPNext Marley Desk would diverge from the portal, and updates in the portal would be missing in ERPNext.
- **Resolution**:
  - ERPNext Marley HMS is the **sole authoritative database** for all patient EHR and clinical nutrition profiles.
  - MariaDB is used strictly as a **staging inbox** (`patient_assessments`), **form catalog** (`assessment_forms`), and **rules registry** (`clinical_action_rules`).
  - Native Marley fields are maximized:
    - Standard text: `medical_history`, `medication`, `allergies`, `surgical_history`, `tobacco_current_use`, `occupation`, `marital_status`, `other_risk_factors`.
    - Native linked DocTypes: `Patient Allergy`, `Vital Signs`, `Clinical Note`.
- **Alternatives Considered**:
  - *MariaDB-First with One-Way Sync to ERPNext*: Rejected. Clinicians using Marley Desk would see stale data, and dual mutations create unresolvable synchronization conflicts.

---

### Decision 2: Grouped Section JSON Fields on ERPNext `Patient`
- **Problem**: How to store detailed clinical nutrition data (e.g. childhood weight trends, tea/coffee cups, breadless meal selections, sweet vs savory cravings, water intake) in ERPNext without creating 50 separate custom columns (which cause HTTP 417 schema drift and rigid migrations) while avoiding one single monolithic JSON blob?
- **Resolution**:
  - Provision **6 grouped section JSON custom fields** on `Patient`:
    1. `custom_eating_behavior_json`: early hunger (`< 2h`), emotional eating, appetite type, meals per day, fast food, soda, tea/coffee cups.
    2. `custom_dietary_preferences_json`: favorite vegetables, favorite proteins, disliked foods, sweets cravings, breadless meals (`4oY5`, `pV6X`).
    3. `custom_weight_history_json`: childhood weight trend, last year weight, highest weight, lowest weight, previous diets (count, duration, kg lost, method).
    4. `custom_lifestyle_activity_json`: physical activity flag, activity level, weekly exercise frequency, work nature, sleep quality/issues.
    5. `custom_family_clinical_history_json`: family chronic diseases, disease nature, family weight trend, family average weight.
    6. `custom_extra_clinical_fields_json`: dynamic overflow bucket for new or custom forms.
  - Add **3 core scalar custom fields** for fast indexing/filtering:
    - `custom_clinical_condition_tags` (Small Text: e.g. "Kidney Disease, Anemia, IBS")
    - `custom_early_hunger_flag` (Check: 0 or 1)
    - `custom_target_weight_kg` (Float)
- **Rationale**:
  - Each section card in the UI maps 1:1 to a grouped JSON field.
  - New survey questions within an existing section require zero ERPNext schema migrations.
  - UI components can load and render sections modularly without parsing a monolithic payload.

---

### Decision 3: 100% Dynamic Form-to-Profile Mapping in Assessment Settings
- **Problem**: `evu5SnvQzaus.config.ts` had placeholder widget IDs, resulting in 39 of 44 questions falling into `raw_unmapped_json`.
- **Resolution**:
  - Map all 44 real Fillout widget IDs into the declarative config:
    - `2CgWh8WAvuZ3BFjkSci4JT` → `chronicDiseasesChecklist`
    - `cCaFSQEphjXGQyd25wHcek` → `medicationsList`
    - `wYY51rKJgr4C5nH2FxihH9` → `surgeryType`
    - `uh8AJE4VTHXBFfKkCVbCMF` → `earlyHunger` (triggers `< 2h` flag)
    - `tu9uNWgYcB4wgbBRUuRj6a` → `emotionalEating`
    - `woHVFpKp6na7H5Ft1U24HB` → `sweetsOrSavory`
    - `4oY5` & `pV6X` → `breadlessMeals`
    - `5T9rJMJeidN65Sav5Lj81P` → `childhoodWeight`
    - `hQJ8iw1RzPtFvBzDM5S6FX` → `lastYearWeightKg`
    - `he9GXdDsBpH2FuPcmjyw8U` → `highestWeightKg`
    - `rhEdscyez2Zm5KVsPuLovq` → `lowestWeightKg`
    - `d64mxWmRL8NuvYLvAbGG4h` & `egV2` → `familyWeightTrend`
  - Store form mapping definitions in `assessment_forms.field_mappings_json` so any new external or internal form can be mapped dynamically in `/admin/settings/assessments/forms`.

---

### Decision 4: Approval-Gated Profile Sync with Before/After Diff
- **Problem**: When a patient submits an intake form or weekly check-in, unverified or erroneous client entries could immediately overwrite the doctor's verified medical record.
- **Resolution**:
  - Webhook ingestion saves the submission strictly into MariaDB `patient_assessments` with `status: 'Submitted'`.
  - When the dietitian opens `/admin/online-care/assessments/[id]`, they see:
    - The full survey answers organized into clinical sections.
    - A **"Proposed Profile Updates Diff"** showing existing `Patient` values vs incoming answers.
    - Staff notes input.
  - Only when the dietitian clicks **"Approve Assessment"**:
    1. Optimistic lock check verifies `version`.
    2. Status updates to `Approved` with `reviewedBy` and `reviewedAt`.
    3. An atomic sync service updates `Patient` on ERPNext Marley HMS.
    4. An immutable audit log records `APPROVE_AND_SYNC_PATIENT_PROFILE`.
- **Rationale**: Enforces clinical governance (Constitution Principle IX) and guarantees medical file integrity.

---

### Decision 5: Clinical Action Rules Engine in Assessment Settings
- **Problem**: Clinicians currently deduce dietary protocols manually. The clinic needs a flexible rules engine where admins can define condition-to-action rules (e.g. IBS → Low-FODMAP).
- **Resolution**:
  - Add a dedicated nested sub-route `/admin/settings/assessments/clinical-actions`.
  - Persist rules in MariaDB table `clinical_action_rules`:
    - `rule_id`: string
    - `rule_name`: string
    - `category`: 'medical_condition' | 'eating_behavior' | 'anthropometry' | 'lifestyle' | 'allergy'
    - `condition_logic_json`: typed rules AST (e.g. `{ field: 'eating_behavior.early_hunger', op: 'eq', value: 'yes' }` or `{ field: 'vitals.bmi', op: 'lt', value: 18.5 }`)
    - `action_type`: 'dietary_protocol' | 'allergen_exclusion' | 'caloric_density' | 'lifestyle_modification'
    - `action_title_ar`, `action_title_en`: string
    - `action_description_ar`, `action_description_en`: text
    - `dietary_tags_json`: array of strings (e.g. `['low_fodmap', 'high_fiber', 'gluten_free']`)
    - `priority`: number
    - `is_active`: boolean
  - The evaluator runs against the patient's current `PatientDoc` + `VitalSignsDoc[]` + `PatientAllergy[]` to produce real-time advisory guidance.
- **Alternatives Considered**:
  - *Hardcoded `if/else` checks in the UI*: Rejected per Constitution Principle II (No Hardcoded Values) and Anti-Pattern #004.
  - *Form-scoped rules*: Rejected because rules like BMI underweight or allergies apply regardless of which form collected the data.

---

### Decision 6: Live ERPNext Marley HMS Assessment Template Fix
- **Problem**: `erpnextAssessmentSyncProjector` posts `assessment_template: entry.formId` (`evu5SnvQzaus`), which fails with HTTP 417: `Could not find Assessment Template: evu5SnvQzaus`. Marley HMS has zero templates created.
- **Resolution**:
  - Create an idempotent script `seed-marley-assessment-template.ts` that creates `Patient Assessment Template` named `Nutrition Assessment Template` on ERPNext Marley HMS.
  - Update `erpnextAssessmentSyncProjector` to resolve the real `erpnext_template_name` from `assessment_forms` (which defaults to `Nutrition Assessment Template`).
- **Rationale**: Eliminates the HTTP 417 error on assessment sync.
