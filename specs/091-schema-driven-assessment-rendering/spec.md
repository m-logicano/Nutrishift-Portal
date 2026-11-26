# Feature Specification: Dynamic Categorized Schema-Driven Assessment Form Renderer

**Feature Branch**: `091-schema-driven-assessment-rendering`  
**Created**: 2026-11-23  
**Status**: Ready for Planning  
**Input**: User discussion and design alignment on schema-driven assessment rendering and structured categorized form schemas.

---

## Background & Problem Statement

Currently, the clinical review route `/admin/online-care/assessments/[id]` (`AssessmentDetailPage` & `AssessmentDetailView`) unconditionally renders 6 hardcoded static React cards specifically designed for the baseline intake form (`evu5SnvQzaus`):
- `PersonalHistoryCard` (البيانات الشخصية والديموغرافية)
- `ObesityActivityCard` (تاريخ زيادة الوزن والنشاط البدني)
- `MedicalHistoryCard` (التاريخ الصحي والإكلينيكي)
- `FoodPreferencesCard` (تفضيلات الأطعمة والمشروبات)
- `DietaryHabitsCard` (العادات والنمط الغذائي)
- `FamilyHistoryCard` (التاريخ الوراثي والعائلي)

When a clinician opens an assessment submitted from a different questionnaire — such as the **72-Hour Food Recall** (`nutrishift-food-recall-72h`) or the **3-Symptoms Complaint Form** (`3-symptoms-complain-form`) — the page forces that submission into these 6 intake cards. Because those forms do not collect intake fields, all 6 cards display empty placeholder dashes (`-` / `لا يوجد`), while the actual submitted data (e.g. Day 1/2/3 meals, daily macros, chief complaints) remains completely hidden or inaccessible.

Furthermore, new forms created via `/admin/settings/assessments/forms` cannot be visually reviewed without modifying source code.

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Review Multi-Day Food Recall Assessments Without Incompatible Schema Leaks (Priority: P1)

As a clinical dietitian reviewing a submitted 72-Hour Food Recall assessment on `/admin/online-care/assessments/[id]`,  
I want to see the patient's actual recorded meals grouped by day (Day 1, Day 2, Day 3) along with the computed clinical nutrition averages (calories, protein/carbs/fat split, clinical defects, and swaps),  
So that I never see irrelevant blank intake cards (weight history, surgeries, smoking, family diseases) and can conduct an immediate clinical assessment.

**Why this priority**: Directly resolves the broken UI and incompatible schema in the active clinical workflow demonstrated in production.

**Independent Test**: Load `/admin/online-care/assessments/6e10913c-5487-4648-9538-46a797cf56fa` (or any `food_recall` assessment); verify that zero blank intake cards appear, the 72-hour macro/calorie banner renders, and the day-by-day recall sections are visually rendered with submitted breakfast, lunch, and dinner text.

**Acceptance Scenarios**:
1. **Given** a submitted assessment where `assessment_type = 'food_recall'` or `form_id = 'nutrishift-food-recall-72h'`, **When** staff visits `/admin/online-care/assessments/[id]`, **Then** the view renders the Food Recall clinical telemetry dashboard and the categorized day cards (`Day 1 Food Recall`, `Day 2 Food Recall`, `Day 3 Food Recall`).
2. **Given** a food recall assessment, **When** reviewing the page, **Then** intake-only cards (`PersonalHistoryCard`, `ObesityActivityCard`, `MedicalHistoryCard`, `FoodPreferencesCard`, `FamilyHistoryCard`) are not rendered.

---

### User Story 2 - Dynamic Categorized Form Schema Rendering for All Forms (Priority: P2)

As a clinic administrator or dietitian opening any standard assessment (including primary intake or symptoms complaints),  
I want the review interface to dynamically render section cards and fields derived directly from the form's structured `formSchema`,  
So that every form displays its own localized category cards, field icons, and typed inputs without hardcoded presentation components.

**Why this priority**: Decouples the frontend view from any single questionnaire and enables full support for custom forms configured in settings.

**Independent Test**: Load an intake assessment (`evu5SnvQzaus`) and a symptoms assessment (`3-symptoms-complain-form`); verify both render their own category cards and field values purely from their respective `formSchema.sections`.

**Acceptance Scenarios**:
1. **Given** a form definition in `assessment_forms` with structured `sections[].fields[]`, **When** the assessment detail page loads, **Then** each section renders as a responsive card showing its localized title (`titleAr`/`titleEn`), icon, and field rows.
2. **Given** field values of various types (`text`, `textarea`, `number`, `scale`, `select`, `date`), **When** rendered, **Then** values are formatted cleanly according to their type with appropriate badges or units.

---

### User Story 3 - Unmapped & Additional Questions Graceful Fallback (Priority: P3)

As a clinician reviewing an assessment that contains answers to custom or unmapped questions outside the predefined categories,  
I want those questions to appear in a dedicated "Additional Questions" category at the bottom,  
So that no patient input is ever lost or silently hidden.

**Why this priority**: Guarantees data completeness and compliance with the Fail Loud / No Silent Data Loss principles.

**Independent Test**: Submit a form containing an unknown question id/name; verify it displays in the `AssessmentUnmappedAnswersCard` with its raw name and value intact.

**Acceptance Scenarios**:
1. **Given** an assessment with entries in `rawUnmappedQuestions`, **When** rendered, **Then** an unmapped questions card displays at the bottom listing all question names and values.

---

## Edge Cases

- **Form has no `formSchema` in database**: System falls back to `GenericQaSchemaAdapter` or displays the raw unmapped questions card rather than throwing an error or rendering blank intake cards.
- **Form has both raw questions and calculated clinical analysis (e.g. Food Recall)**: View displays the Clinical Telemetry overview (macros, defects, swaps) followed by the categorized question cards for full transparency.
- **Empty field values**: Fields without patient answers display clean empty indicators (`—`) rather than collapsing or misaligning the grid.
- **Bilingual support (AR / EN)**: All section titles, field labels, and telemetry cards respect the active `locale` (`ar` RTL / `en` LTR).

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST determine the presentation template for `/admin/online-care/assessments/[id]` based on `assessment_type` and `formDef.formSchema`.
- **FR-002**: System MUST provide a generic `<DynamicFormSchemaRenderer />` component that takes `sections: InternalFormSection[]` and submitted answer data, rendering one responsive clinical card per category.
- **FR-003**: System MUST render field values formatted by their declared schema type:
  - `scale`: Numeric severity badge (1-10) with color grading (emerald / amber / rose).
  - `textarea`: Multi-line text block with whitespace preservation.
  - `number`: Formatted number with optional units.
  - `text` / `select`: Standard typography with Lucide field icons.
- **FR-004**: For assessments where `assessment_type === 'food_recall'`, the system MUST render the Food Recall Clinical Telemetry Dashboard (daily calories, macro split bar, recorded days, identified defects, and proposed swaps) alongside the 3-day meal categories.
- **FR-005**: For assessments where `assessment_type === 'symptoms'`, the system MUST render the Chief Complaints categorized cards.
- **FR-006**: Existing intake assessments (`evu5SnvQzaus`) MUST continue to display all 6 clinical categories with zero visual regression, now driven dynamically by the structured `formSchema.sections`.
- **FR-007**: System MUST preserve all existing clinical review actions: Mark In Review, Approve Assessment, Resolve Conflict, and Staff Notes.

### Key Entities

- **`AssessmentFormDefinition`**: Defines `formId`, `titleAr`, `titleEn`, and `formSchema: { sections: InternalFormSection[] }`.
- **`InternalFormSection`**: Category grouping containing `id`, `titleAr`, `titleEn`, `icon`, and `fields: InternalFormField[]`.
- **`InternalFormField`**: Question definition containing `id`, `labelAr`, `labelEn`, `type`, `icon`, `required`, and optional units.
- **`PatientAssessmentLedgerEntry`**: The submitted record containing `assessmentType`, `sections`, `vitals`, `clinicalFlags`, and `rawUnmappedQuestions`.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of Food Recall assessment visits display day-by-day recall meals and macro averages with zero blank intake cards.
- **SC-002**: Any new form created in `/admin/settings/assessments/forms` with a valid `formSchema` renders its categories and fields immediately upon submission without frontend code deployments.
- **SC-003**: Zero visual regressions on existing intake assessment review views (verified via static markup snapshot tests).
- **SC-004**: Full test suite passes: `pnpm lint`, `pnpm type-check`, `pnpm test`, and `pnpm build`.

---

## Assumptions

- Standard clinical themes (Nutrishift light clinical theme: `#1C3B2B` forest green, `#C59B48` ochre, white cards, `border-slate-200`) will be maintained across all dynamic cards.
- Form definitions in `assessment_forms` and `seed-catalog.ts` remain the single source of truth for form structure.
- Existing MariaDB database schema for `patient_assessments` and `assessment_forms` already supports this architecture and requires no destructive database migrations.
