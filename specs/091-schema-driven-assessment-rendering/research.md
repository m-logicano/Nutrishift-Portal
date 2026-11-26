# Phase 0 Research: Dynamic Categorized Schema-Driven Assessment Form Renderer

**Feature**: `091-schema-driven-assessment-rendering`  
**Date**: 2026-11-23  
**Status**: Completed

---

## Technical Context & Decisions

### Decision 1: Generic Dynamic Schema Presentation vs Hardcoded Cards

- **Context**: The existing detail view (`AssessmentDetailView.tsx`) directly mounts 6 hardcoded components (`PersonalHistoryCard`, `ObesityActivityCard`, `MedicalHistoryCard`, `FoodPreferencesCard`, `DietaryHabitsCard`, `FamilyHistoryCard`). These were strictly tied to the single initial intake form (`evu5SnvQzaus`). When viewing `nutrishift-food-recall-72h` or `3-symptoms-complain-form`, all 6 cards appear empty.
- **Decision**: Introduce `<DynamicFormSchemaRenderer />` and `<DynamicFormSectionCard />`.
  - Driven by `formDef.formSchema.sections: InternalFormSection[]`.
  - Iterates over each section in the schema and renders a clinical card (`Card`, `CardHeader`, `CardTitle`, `CardContent`).
  - Iterates over `section.fields: InternalFormField[]` and renders typed field values (`text`, `textarea`, `number`, `scale`, `select`, `date`).
- **Rationale**: 
  - Follows Single Responsibility and Open/Closed Principle (Principle V).
  - Eliminates hardcoded domain cards in favor of declarative schema-driven rendering.
  - Automatically supports any new forms created by staff in `/admin/settings/assessments/forms` without code changes.
- **Alternatives Considered**:
  - *Hardcoding 3 new cards for Food Recall and 1 new card for Symptoms*: Rejected because it duplicates presentation logic, violates Open/Closed, and breaks whenever a new form is added in Settings.

---

### Decision 2: Specialized Clinical Intelligence Telemetry Layer

- **Context**: For clinical forms like **Food Recall** (`nutrishift-food-recall-72h`), the patient input (e.g., breakfast text) is analyzed into rich computational telemetry (daily calories, macro split % P/C/F, chrono-nutrition fasting window, identified defects, and proposed clinical swaps).
- **Decision**: Layered Presentation Architecture:
  1. **Header & Actions**: Common to all assessments (patient badge, status badge, audit timestamps, Conflict resolution, In Review, Approve).
  2. **Specialized Clinical Telemetry Overlay**:
     - If `assessment_type === 'food_recall'` (or `sections.foodRecallAnalysis` is present): Render the `FoodRecallTelemetryBanner` displaying cumulative calorie/macro split bar, recorded days, identified defects with severity badges, and proposed swaps.
     - If `vitals` are recorded: Render `AssessmentClinicalAlerts` (chronic diseases, medications, pregnancy/lactation).
  3. **Categorized Schema Sections**: Rendered dynamically via `<DynamicFormSchemaRenderer />`.
     - For Food Recall: Day 1 Recall card, Day 2 Recall card, Day 3 Recall card.
     - For Intake: Personal Data, Weight History, Medical History, Food Preferences, Habits, Family History.
     - For Symptoms: Chief Complaints & Symptoms card.
  4. **Unmapped Questions Fallback**: Render any additional or unexpected webhook answers in `<AssessmentUnmappedAnswersCard />`.
- **Rationale**: Clinicians get both the computed medical intelligence (high-level decision support) and the granular recorded answers (evidence/audit trail) in one unified screen.
- **Alternatives Considered**:
  - *Showing only raw form answers*: Loses the dietitian's macro calculations and defect swaps.
  - *Showing only the telemetry modal*: Requires clicking a modal and hides form answers from the primary review route.

---

### Decision 3: Value Resolution Strategy Across Diverse Ingestion Adapters

- **Context**: Different adapters store submitted data with slightly different key structures:
  - `FilloutEvu5SnvQzausAdapter`: stores structured sections (`sections.personalHistory`, `sections.medicalHistory`, etc.).
  - `GoogleFormsSchemaAdapter`: stores sections (`personalHistory`, `medicalHistory`, `dietaryHabits`, `generalQuestions`).
  - `FoodRecallSchemaAdapter`: stores `sections.foodRecallAnalysis` and meal items.
  - `InternalFormSchemaAdapter`: stores flat key-value pairs matching field IDs.
  - `GenericQaSchemaAdapter`: stores `genericQA`.
- **Decision**: Implement a canonical `resolveFieldValue(sections, rawUnmapped, sectionId, fieldId)` pipeline:
  1. Look for `sections[sectionId]?.[fieldId]` (camelCase / snake_case normalized).
  2. Look for `sections[fieldId]`.
  3. Look for food recall meal mappings if `sectionId` is a recall day (e.g., `day_1_recall.breakfast`).
  4. Look for matching question in `rawUnmappedQuestions` by matching field ID or localized label.
  5. Fall back cleanly to `null` (rendered as `—`).
- **Rationale**: Guarantees resilient value lookup across all historical and new ingestion formats without silent failures (Principle I & VI).

---

### Decision 4: Field Type Renderers & Clinical Polish

- **Decision**: Support the canonical `InternalFormFieldType` enum:
  - `text`: Clean typography with Lucide icon.
  - `textarea`: Multi-line text block with `whitespace-pre-wrap` inside a light gray panel.
  - `number`: Formatted number with unit suffix.
  - `scale`: Visual severity chip (1-3: emerald, 4-6: amber, 7-10: rose).
  - `date`: Formatted calendar date.
  - `select` / `radio`: Highlighted badge.
- **Rationale**: Consistent with Nutrishift light clinical theme (`#1C3B2B` forest green / `#C59B48` ochre / `#F8FAFC` background).
