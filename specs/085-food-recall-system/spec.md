# Feature Specification: 085-food-recall-system

**Feature Branch**: `085-food-recall-system`  
**Feature Number**: `085`  
**Created**: 2026-11-20  
**Status**: Ready for Planning  
**Input**: "need to plan to add to patient profiel 72-h-food-recall as part of hiustory what best optiuon based on current architure make sure clean scalalbekll dynamic also needf to plabn to be mapped form external form. i thuink per our archoture adapter is for paltform not schema or form while schema is saved in db ur are ocfrect it shoudlnt be fields in history as its repeated records and in tab in profile shopw table of sumitted ones but history should has pinned recall may be as json field 2 -shouyld paln stype of recal liek 24-h and 1-week and allow filter view and dccouemnt also filtering bt date. review example json and best unified schema"

---

## 1. Executive Summary & Problem Statement

In clinical nutrition and obesity management, dietary assessment is foundational. Dietitians need to collect, analyze, review, and reference patient food recalls across multiple time horizons:
- **24-Hour Recall** (1 day: acute snapshot or follow-up check-in)
- **72-Hour Recall** (3 days: 2 weekdays + 1 weekend day standard)
- **1-Week Recall** (7 days: full habitual dietary pattern)
- **Custom-Length Recall** (N days: metabolic or clinical trials)

### The Problem:
1. Currently, patient dietary history in the portal (`custom_eating_behavior_json`, `custom_dietary_preferences_json`) is static and coarse (e.g. number of meals per day, favorite vegetables).
2. Dietary food recalls are repeated longitudinal records over time. Storing them as flat `custom_*` fields on the `Patient` DocType violates normalized entity ownership (Architectural Rule 14).
3. Recalls arrive from multiple external platforms (Fillout, Tally, or internal forms), requiring an ingestion pipeline that cleanly separates transport protocol (platform adapter) from questionnaire schema mapping (database-driven via `assessment_forms.form_schema_json`).
4. Real-world LLM-generated recall analysis JSON files often contain encoding quirks (corrupted UTF-8 bytes, missing array commas, control characters) that crash standard parsers if not sanitized at the boundary.
5. Clinicians reviewing a patient's medical dossier need an instant glance at the patient's **representative food intake pattern** without sifting through historical logs, while maintaining full access to the complete longitudinal ledger.

### The Solution:
A **Two-Tier Longitudinal Food Recall System**:
1. **Tier 1 (Complete Longitudinal Ledger)**: All submitted food recalls are ingested into the existing `patient_assessments` table (`assessment_type = 'food_recall'`), holding complete multi-day itemized breakdowns, macro calculations, chrono-nutrition metrics, and clinical swaps in `sections_json` (MariaDB).
2. **Tier 2 (Pinned Clinical Dossier Snapshot)**: A compact summary (<1 KB) pinned by the dietitian stored in `PatientDoc.custom_pinned_food_recall_json` (ERPNext), rendered directly in the patient profile's "البيانات الطبية" (Medical Data) dossier tab.
3. **Interactive Recalls Ledger & Filtering**: A dedicated view mode in the Assessments section with filters by scope (`24-h`, `72-h`, `1-week`, `custom`), date range, and status (`Submitted`, `In_Review`, `Approved`).
4. **Clinical Document Modal**: A printable clinical report modal presenting per-day itemized tables, macro distribution splits, identified nutritional defects, and proposed clinical swaps.

---

## 2. User Scenarios & Acceptance Criteria *(mandatory)*

### User Story 1 — Ingestion of Multi-Scope Recalls via Dynamic Schema Adapter (Priority: P1) 🎯 MVP
**As an** automated ingestion pipeline and clinical dietitian,  
**I want** food recall submissions from external forms (Fillout, Tally) and internal web forms to be mapped through a DB-driven schema into a unified multi-scope data model,  
**So that** any recall (24-h, 72-h, 1-week, or custom) is accurately validated and stored in `patient_assessments`.

#### Acceptance Scenarios:
1. **Given** a food recall webhook payload from Fillout or Tally, **When** ingested, **Then** the platform adapter extracts standard questions and the `food_recall_v1` schema adapter dynamically maps questions into N-day structured entities based on `assessment_forms.form_schema_json`.
2. **Given** a raw submission containing formatting glitches (missing commas between array elements, non-printable control characters, or non-UTF-8 bytes), **When** processed by `sanitizeRecallJsonService`, **Then** the payload is repaired and validated against `UnifiedFoodRecallAnalysisSchema` without silent error swallowing or unhandled crashes.
3. **Given** a successfully validated recall, **When** written to MariaDB, **Then** `assessment_type` is set to `'food_recall'`, `recall_scope` is populated (`24-h` | `72-h` | `1-week` | `custom`), and `status` is set to `'Submitted'`.

---

### User Story 2 — Longitudinal Food Recalls Ledger in Patient Profile (Priority: P1) 🎯 MVP
**As a** clinical nutritionist viewing a patient's profile (`/admin/patients/[id]?section=assessments`),  
**I want** to view a dedicated, filterable table of all submitted food recalls for this patient,  
**So that** I can track nutritional trends, review unapproved recalls, and inspect dietary habits over time.

#### Acceptance Scenarios:
1. **Given** the patient profile Assessments section, **When** filtering by `assessment_type = 'food_recall'`, **Then** the view renders `PatientFoodRecallsView` displaying columns: Date Range, Recall Scope (`24-h`, `72-h`, `1-week`, `custom`), Status badge, Average Daily Calories, Macro Split (P/C/F %), and Action buttons.
2. **Given** multiple recalls across time, **When** using `PatientFoodRecallFiltersToolbar`, **Then** the table filters dynamically by scope type (`all`, `24-h`, `72-h`, `1-week`), status (`all`, `Submitted`, `In_Review`, `Approved`), and date range.
3. **Given** an unreviewed recall (`Submitted`), **When** the clinician transitions it to `Approved`, **Then** optimistic locking validates the record version and enables the "Pin to Dossier" capability.

---

### User Story 3 — Pinned Food Recall in Medical Dossier (Priority: P1) 🎯 MVP
**As an** attending physician or dietitian in a consultation session,  
**I want** the patient's representative/latest approved food recall summary pinned to the Medical Dossier ("البيانات الطبية"),  
**So that** I can immediately assess the patient's typical calorie and macro split alongside eating behaviors without navigating away from the clinical chart.

#### Acceptance Scenarios:
1. **Given** an approved food recall in the recalls ledger, **When** the dietitian clicks "Pin to Dossier", **Then** a Server Action (`pinPatientFoodRecallAction`) generates a compact snapshot (`PinnedFoodRecallSnapshot`, <1 KB) and persists it to ERPNext `PatientDoc.custom_pinned_food_recall_json`.
2. **Given** a patient with a pinned recall, **When** opening the "البيانات الطبية" subtab in `PatientFullDossierCards`, **Then** `PatientPinnedFoodRecallCard` renders between Eating Behaviors and Family History, showing: Scope, Date Range, Avg Calories, Macro Split %, Top 3 Identified Defects, and Dietitian Pinned Info.
3. **Given** a pinned recall card, **When** the clinician clicks "Unpin", **Then** the snapshot is cleared with confirmation and optimistic concurrency guard.
4. **Given** an unapproved recall (`Submitted` or `In_Review`), **When** attempting to pin, **Then** the system throws an explicit validation error ("Only approved recalls can be pinned").

---

### User Story 4 — Clinical Document Modal & Print View (Priority: P2)
**As a** dietitian or patient coordinator,  
**I want** to open a comprehensive, printable clinical document of any food recall,  
**So that** I can review full meal-by-meal items, chrono-nutrition timings, nutritional defects, and share clinical swaps with the patient.

#### Acceptance Scenarios:
1. **Given** any food recall row in `PatientFoodRecallsView`, **When** clicking "View Document" (`📄`), **Then** `PatientFoodRecallDocumentModal` opens displaying:
   - Header with patient code, name, recall scope, and collection dates.
   - Per-day expandable cards showing each meal slot (Breakfast, Lunch, Dinner, Snacks), items, portion grams, preparation methods, and item macros.
   - Daily totals with water intake and chrono-nutrition metrics (eating window hours, overnight fasting hours).
   - 3-day / N-day overall averages and macro split percentage.
   - Clinical Assessment section with identified defects (color-coded by severity) and proposed clinical food swaps.
2. **Given** the document modal, **When** clicking "Print Report", **Then** window print stylesheets cleanly format the document into a high-fidelity clinical report with page breaks.

---

## 3. Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST support 4 standard recall scopes: `'24-h'`, `'72-h'`, `'1-week'`, and `'custom'` via `FoodRecallScopeSchema`.
- **FR-002**: System MUST ingest submissions through `patient_assessments` with `assessment_type = 'food_recall'`.
- **FR-003**: System MUST execute JSON sanitization (`sanitizeRecallJsonService`) before schema validation to strip control characters, normalize UTF-8, and repair missing array commas.
- **FR-004**: System MUST validate full recall analyses against `UnifiedFoodRecallAnalysisSchema` (Tier 1) at the ingestion boundary.
- **FR-005**: Schema mapping from external questionnaires MUST be read from DB (`assessment_forms.form_schema_json`) via `FoodRecallSchemaAdapter`, decoupling platform adapters (Fillout/Tally) from form question schemas.
- **FR-006**: System MUST persist a `recall_scope` column in `patient_assessments` indexed for fast filtering.
- **FR-007**: System MUST provide a Server Action `pinPatientFoodRecallAction` that validates `'Approved'` status and writes `PinnedFoodRecallSnapshotSchema` to ERPNext `PatientDoc.custom_pinned_food_recall_json`.
- **FR-008**: System MUST provide a Server Action `unpinPatientFoodRecallAction` with optimistic concurrency check.
- **FR-009**: System MUST render `PatientFoodRecallsView` within the Assessments section when filtering by `food_recall`.
- **FR-010**: System MUST render `PatientPinnedFoodRecallCard` inside `PatientFullDossierCards` under `activeSubTab === 'medical'`.
- **FR-011**: System MUST render `PatientFoodRecallDocumentModal` with itemized meals, macro splits, chrono-nutrition indicators, defects, and swaps.
- **FR-012**: System MUST localize all UI strings, table headers, defect categories, and meal slots in Arabic and English via `src/copy/food-recall.ar.ts` and `src/copy/food-recall.en.ts`.
- **FR-013**: System MUST store all constants, thresholds, meal slots, and route helpers in `src/config/food-recall.ts` (No hardcoded values).
- **FR-014**: System MUST NOT call Server Actions for read queries or background warming in `useEffect` (Rule 15 compliance).
- **FR-015**: System MUST fail loud with explicit domain errors on schema mismatches or unrepairable JSON payloads (Rule 1 compliance).

### Edge Cases

- **Corrupted Raw JSON**: Malformed JSON from LLM or external webhook is sanitized via regex and byte-cleaning; if unparseable, marks submission as `Conflict` with explicit `conflictReason` rather than crashing the worker.
- **Missing Portions / Timestamps**: Individual food items with unknown grams (`isQuantityAssumed: true`) or null timestamps are safely aggregated into `clinicalDataQuality.missingPortionItems` and `missingTimestampsDays`.
- **Patient Without Pinned Recall**: `PatientFullDossierCards` renders a clean "No pinned recall" state with a button linking to the Assessments section.
- **Concurrent Pinning**: Optimistic locking via `version` token on `patient_assessments` prevents double-pinning or conflicting state transitions.
- **Custom-Length Recall (N > 7)**: Daily cards support virtualized or paginated rendering in the document modal to prevent UI lag on 14-day or 30-day logs.
