# Phase 0: Technical Research & Architectural Decisions

**Feature**: `085-food-recall-system`  
**Date**: 2026-11-20  
**Status**: Completed  

---

## 1. Research Overview

This feature plans the implementation of a multi-scope dietary food recall system (24-h, 72-h, 1-week, and custom N-day) for patient profiles in Nutrishift Portal. It incorporates lessons learned from real-world LLM-generated recall analysis files (which contain missing commas, non-UTF-8 artifacts, and non-printable control characters) and aligns strictly with the clinic's architectural constitution and rules log.

Seven critical architectural and engineering decisions were analyzed and resolved.

---

## 2. Architectural Decisions & Trade-Offs

### Decision 1: Two-Tier Storage Architecture (Ledger vs Pinned Snapshot)

- **Decision**:
  - **Tier 1 (Complete Longitudinal Ledger)**: Store full multi-day recall analyses in MariaDB `patient_assessments` table (`assessment_type = 'food_recall'`), storing the itemized meal logs, portions, macros, chrono-metrics, and swaps in `sections_json` (MEDIUMTEXT, ~15–35 KB).
  - **Tier 2 (Pinned Medical Dossier Snapshot)**: Store a compact, human-verified summary snapshot (<1 KB) on ERPNext `PatientDoc.custom_pinned_food_recall_json`.
- **Rationale**:
  - **Entity Ownership & Rule 14 Compliance**: Food recalls are time-series events (a patient can have dozens over a year). Storing repeated records or bulky multi-day meal logs as flat `custom_*` fields on the `Patient` DocType pollutes the clinical EHR, causes schema bloat, and slows down patient directory queries.
  - **Quick Clinical Reference**: During an active consultation, clinicians opening "البيانات الطبية" (Medical Data) in `PatientFullDossierCards` need an instant glance at the patient's typical calorie and macro split alongside eating behaviors without navigating away or waiting for secondary queries.
  - **Explicit Human Governance**: Pinned recalls are chosen explicitly by the dietitian. Multiple approved recalls may exist; the clinician decides which one represents the patient's baseline or latest intervention.
- **Alternatives Considered**:
  - *Storing everything as flat fields on PatientDoc*: Rejected per Rule 14 (Normalized Entity Ownership).
  - *Querying MariaDB on every dossier card render*: Rejected because it introduces unnecessary cross-database joins and slows down the instant SSR first-paint of the patient profile.
  - *Creating a brand new MariaDB table (`patient_food_recalls`)*: Rejected because `patient_assessments` already provides status workflow (`Submitted`, `In_Review`, `Approved`), sync state, deduplication, identity resolution, and optimistic locking.

---

### Decision 2: Decoupling Platform Adapters from Questionnaire Schema Mappings

- **Decision**:
  - **Platform Adapters** (`FilloutAdapter`, `TallyAdapter`, `InternalFormAdapter`): Handle transport protocol only (HMAC webhook verification, payload extraction, question normalization).
  - **Schema Mapping**: Database-driven via `assessment_forms.form_schema_json`. A dedicated `food_recall_v1` schema adapter key reads this mapping from the DB to parse flat form responses into structured N-day recall entities.
- **Rationale**:
  - Different forms (e.g. an intake 72-h recall vs a follow-up 24-h check-in form on Fillout or Tally) have different question IDs and layouts. Hardcoding form mappings in code creates code churn whenever form fields change in external builders.
  - Open/Closed Principle: Clinic administrators can configure new food recall forms or update field mappings in the database without requiring code deployments.
- **Alternatives Considered**:
  - *Hardcoding Fillout question IDs in a code adapter*: Rejected per user correction and Rule 10 (Port/Registry pattern & DB-driven schemas).

---

### Decision 3: Resilient JSON Sanitization & Byte Normalization Pipeline

- **Decision**: Introduce a pure service `sanitizeRecallJsonService` at the ingestion boundary that executes:
  1. Non-printable control character stripping (bytes `0x00`–`0x08`, `0x0B`–`0x0C`, `0x0E`–`0x1F` except standard whitespace `\t`, `\n`, `\r`).
  2. Missing array comma repair: regex replacements for `}\s*{` $\rightarrow$ `},{` and `}\s*"` $\rightarrow$ `},"` within JSON array bounds.
  3. UTF-8 normalization: converting mixed or corrupt multi-byte sequences to valid Unicode with `U+FFFD` replacement for unrecoverable sequences.
  4. Loud validation failure: If the payload cannot be parsed after deterministic repair passes, the service fails loud with structured context and marks the assessment status as `Conflict` with `conflictReason = 'unrepairable_json_payload'`, preventing background queue crashes.
- **Rationale**:
  - Analysis of actual production sample files (`72h_Food_Recall_Analysis_PAT-2026-RECALL-01_2026-11-19.json`) revealed that LLM-generated recall exports frequently suffer from byte encoding inconsistencies and dropped commas between meal items.
  - Fail Loud Principle (Constitution Principle I): While automatic repair rescues common formatting glitches, unrecoverable data must never be silently swallowed or truncated.
- **Alternatives Considered**:
  - *Blind `JSON.parse` with try/catch fallback to empty*: Rejected as it silently loses critical patient dietary records.
  - *Relying solely on external form validation*: Rejected because AI-assisted pipelines and external webhooks operate outside portal frontend control.

---

### Decision 4: Dynamic Horizon Scope Model (`24-h`, `72-h`, `1-week`, `custom`)

- **Decision**: Replace the rigid 3-day schema (`day_number: enum [1, 2, 3]`, `maxItems: 3`) with a flexible, dynamic schema:
  - `recallScope: '24-h' | '72-h' | '1-week' | 'custom'`
  - `recallDays: Array<Day>` (array length: 1 for 24-h, 3 for 72-h, 7 for 1-week, N for custom).
  - Explicit calendar date (`date: YYYY-MM-DD`) and day classification (`dayType: 'weekday' | 'weekend'`) per day.
- **Rationale**:
  - Clinical reality requires different recall lengths: quick 24-hour recalls for routine follow-ups, 72-hour recalls (2 weekdays + 1 weekend day) for metabolic baseline intake, and 7-day logs for comprehensive athletic or complex clinical cases.
  - Day type classification (`weekday` vs `weekend`) is essential in clinical nutrition to detect weekend caloric surges and social eating patterns.
- **Alternatives Considered**:
  - *Creating separate DocTypes/schemas for 24-h and 72-h recalls*: Rejected because the underlying nutritional entities (meals, items, macros, swaps) are 100% identical.

---

### Decision 5: Clinical Document Export Protocol (Browser Print View vs Server PDF)

- **Decision**: Implement a high-fidelity modal `PatientFoodRecallDocumentModal` with clean CSS print media queries (`@media print`) and page-break rules, allowing immediate 1-click printing and "Save to PDF" via the browser's native print engine.
- **Rationale**:
  - Zero heavy server-side headless browser dependencies (e.g. Puppeteer, Chromium binaries) that consume 300MB+ RAM and complicate containerized production deployments.
  - Matches the established pattern used across the Nutrishift portal for InBody diagnostic reports and sales invoices.
  - Instant client-side rendering with full bilingual RTL/LTR typography support.
- **Alternatives Considered**:
  - *Server-side PDF generation via Puppeteer*: Deferred. High resource overhead with no clinical advantage over native browser print rendering for MVP.

---

### Decision 6: Optimistic Concurrency & Governance for Pinning Actions

- **Decision**:
  - Pinning is restricted exclusively to recalls with `status === 'Approved'`.
  - The `pinPatientFoodRecallAction` Server Action verifies that the target assessment is approved and matches the current `version` token before generating the snapshot and persisting to `PatientDoc.custom_pinned_food_recall_json`.
  - An `unpinPatientFoodRecallAction` allows dietitians to clear the pinned card when obsolete.
- **Rationale**:
  - Clinical integrity: An unreviewed or draft recall must never be pinned to the patient's primary medical chart where attending physicians make clinical decisions.
  - Concurrency safety: Prevents race conditions where two clinicians review or pin different assessments simultaneously.
- **Alternatives Considered**:
  - *Automatically pinning the latest submitted recall*: Rejected because unverified patient submissions may contain gross inaccuracies or unverified quantities.

---

### Decision 7: App Router Data Fetching & Workspace Section Integration

- **Decision**:
  - The recalls ledger is integrated into the existing **Assessments** workspace section (`PatientProfileWorkspace.tsx`).
  - When filtering by `assessment_type = 'food_recall'`, `PatientFoodRecallsView` renders with dedicated scope, date, and status filter toolbars.
  - Server Actions are used **strictly for mutations** (`pinPatientFoodRecallAction`, `unpinPatientFoodRecallAction`, `updateAssessmentReviewStatusAction`).
  - Read queries for the recalls list are handled via Server Component props or HTTP `GET` Route Handlers. Never call Server Actions inside `useEffect` for data loading (Rule 15 compliance).
- **Rationale**:
  - Conforms to Rule 1 (Same Data Object Tab Test): The patient profile workspace operates on a single patient entity.
  - Eliminates the infinite revalidation loop trap documented in Architectural Error Case #008.
