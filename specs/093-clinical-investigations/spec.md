# Feature Specification: Clinical Labs & Investigations Platform

**Feature Branch**: `093-clinical-investigations`  
**Created**: 2026-11-25  
**Status**: Approved Architecture — Spec Ready for Implementation Planning  
**Supersedes**: `055-investigations-management` (unimplemented draft prior to Specs `077`/`078`/`084` and without dynamic catalog, workflow orchestration, or external-only scope lock)  
**Input**: Chat discussion and approved "Clinical Investigations Clean Architecture Plan" synthesized from `mdiprove-local` business logic and Marely HMS / Nutrishift Portal architecture.

---

## Executive Scope & Confirmed Business Decisions

Clinicians regularly order diagnostic investigations across three clinical modalities — **Laboratory Panels** (single analytes such as HbA1c, Ferritin, Fasting Insulin, and compound panels such as CBC, Lipid Profile, Thyroid Profile), **Imaging / Radiology** (Abdominal Ultrasound, DEXA Bone Density, MRI, CT, X-Ray, Mammography), and **Other Diagnostic Studies** (ECG, Echocardiography, Spirometry, Endoscopy).

All diagnostic investigations are **ordered by clinic practitioners and completed externally at commercial diagnostic centers** (e.g., Al Mokhtabar, Alfa, El Borg, Cairo Scan). There is no on-site clinic phlebotomy, specimen handling, or lab bench billing. Results return as multi-page PDFs or camera photos uploaded either by clinic staff or by patients via a secure, zero-chart-exposure upload link, undergo automated Google Gemini multimodal extraction and deterministic clinical validation, and remain **clinician-facing** inside the clinical workspace with **on-demand bilingual PDF clinical report exports**.

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Dynamic Catalog, Multilingual Aliases & Custom Clinical Order Panels (Priority: P1)

As a clinical director or practitioner,  
I want a dynamic, runtime-editable diagnostic catalog (tests, sub-analytes, age/sex-specific reference ranges, critical cutoffs, unit conversion factors, multilingual lab aliases, and reusable multi-domain order panels scoped globally or per practitioner),  
So that clinicians can order single tests or one-click baseline workup panels (e.g., *Obesity Baseline Panel*, *PCOS Endocrine Workup*) and add regional laboratory naming variants without code deployments.

**Why this priority**: Every ordering, AI mapping, reference-range evaluation, and longitudinal trend capability depends on an extensible, runtime-managed catalog rather than static hardcoded lists.

**Independent Test**: Add a new test with 3 sub-parameters, age/sex reference bounds, a regional Arabic/English alias, and bundle it into a practitioner-scoped panel; confirm the panel appears immediately in the clinician order selector without redeploying.

**Acceptance Scenarios**:
1. **Given** a multi-domain panel containing 5 lab tests and 1 abdominal ultrasound, **When** a clinician places the order for a patient, **Then** the system creates a structured order with unique reference `INV-YYYY-NNNN` grouping items cleanly by domain (`laboratory`, `imaging`, `other`) along with patient preparation/fasting instructions.
2. **Given** a newly encountered regional lab abbreviation (e.g., `"صورة دم كاملة"` or `"Glycosylated Hb"`), **When** an authorized clinician promotes it as an alias during result review or in catalog settings, **Then** subsequent extractions map that label automatically to the canonical catalog item and analyte.

---

### User Story 2 - External Order Dispatch, Printable Requisition & Zero-PII Patient Upload Portal (Priority: P1)

As a clinician or receptionist dispatching an external diagnostic order,  
I want to print/export a clean bilingual order requisition (including fasting/preparation instructions and an optional QR upload link) and optionally dispatch an expiring upload link to the patient via clinic messaging workflows,  
So that patients know exactly which external tests to perform and can securely upload resulting PDFs or camera photos without exposing any admin session or patient chart data.

**Why this priority**: Eliminates manual WhatsApp image downloading and ad-hoc paper tracking while preserving strict privacy on public endpoints.

**Independent Test**: Issue an upload link for an order, open it as an unauthenticated user, verify only patient first name and requested test names + prep instructions display (zero diagnosis/chart PII), upload a valid PDF, and verify reusing an expired/exhausted or invalid token is rejected.

**Acceptance Scenarios**:
1. **Given** a newly created order with patient link dispatch enabled, **When** the clinic's active order workflow executes, **Then** a short-lived upload link is sent to the patient and the order awaits upload (`awaiting_document`) until received or a configured reminder timeout fires.
2. **Given** a patient uploading a valid PDF or multi-page image set through `/upload/[token]`, **When** upload completes, **Then** files pass magic-byte inspection and SHA-256 duplicate checks, attach privately to the patient record, transition the order to `document_uploaded`, and trigger asynchronous extraction.

---

### User Story 3 - Multi-Page AI Extraction, Catalog Normalization & Deterministic Evaluation (Priority: P1)

As a clinician reviewing external laboratory or radiology reports,  
I want the system to automatically extract test panels, analytes, values, units, and imaging conclusions using a standardized configurable Gemini multimodal extraction workflow, normalize names against the dynamic alias catalog, validate unit compatibility, and compute deterministic abnormal/critical flags using patient age and sex,  
So that multi-test commercial lab PDFs populate review drafts rapidly while potential OCR errors, ambiguous matches, and dangerous unit mismatches fail loudly for human verification.

**Why this priority**: Commercial Egyptian/GCC lab PDFs routinely combine multiple test panels across pages with mixed SI/conventional units; silent miscalculation or guessing poses direct patient safety risk.

**Independent Test**: Upload a multi-page external PDF containing CBC + HbA1c + Fasting Glucose (in `mmol/L` against a `mg/dL` threshold) + an unrecognized test label; verify deterministic conversion or explicit `unit_mismatch` flagging, preservation of ambiguous candidates, and critical alert detection.

**Acceptance Scenarios**:
1. **Given** an uploaded multi-test commercial lab PDF, **When** extraction runs via the workflow engine, **Then** decorative section headers without measurements are ignored, true compound tests (e.g., CBC) preserve their sub-analytes, and extracted values populate a `preliminary` review draft with per-field confidence and source text snippets.
2. **Given** an extracted analyte with an incompatible unit lacking a registered deterministic conversion factor, or an unparseable reference interval, **When** evaluation executes, **Then** the system explicitly marks the analyte as `unit_mismatch` or `unevaluated` rather than defaulting to `normal`.
3. **Given** a blurry or handwritten scan that cannot be parsed, **When** extraction fails with a domain failure, **Then** the result transitions to `extraction_failed`, preserves the private document, and allows manual entry or re-extraction without losing attachments.

---

### User Story 4 - Ad-Hoc External Result Ingestion & Explicit Order Linkage Invariants (Priority: P1)

As a clinician or nurse receiving external lab results brought by a walk-in or new patient without a prior clinic order,  
I want to upload and extract external reports directly onto the patient's chart with explicit origin tracking and optional retroactive linkage to an open order,  
So that prior diagnostic history enters the clinical dossier cleanly without corrupting order-fulfillment metrics.

**Why this priority**: Walk-in patients frequently arrive with recent outside lab work that clinicians need extracted into baseline biomarker trends immediately.

**Independent Test**: Upload an external Lipid Profile PDF directly from the patient's dossier without selecting an order; verify `orderId` is empty, `entryOrigin` is `ad_hoc_external`, and retroactive binding to an existing open order succeeds cleanly.

**Acceptance Scenarios**:
1. **Given** a direct upload with no clinic order, **When** saved, **Then** the result records `entryOrigin = 'ad_hoc_external'` and `orderId = null`.
2. **Given** an ad-hoc result that matches a previously pending clinic order, **When** a clinician runs the retroactive link action, **Then** `orderId` binds to the order, matching order items update, and the link action is audit-logged.

---

### User Story 5 - Split-Screen Clinician Verification, Concurrency Guard, EHR Sync & Clinical Alerts (Priority: P1)

As a physician reviewing extracted investigation drafts,  
I want a split-screen workspace displaying the private PDF/image viewer alongside editable analyte/imaging fields, highlighting low-confidence fields, range disagreements, and ambiguous matches, enforcing optimistic concurrency, and triggering critical alerts and clinical EHR synchronization only upon formal sign-off,  
So that unverified AI drafts never pollute clinical charts, trend graphs, or automated nutrition rules.

**Why this priority**: Clinical governance requires human-in-the-loop verification before external data drives medical decisions or EHR persistence.

**Independent Test**: Open a `preliminary` result in two tabs, verify from Tab 1 (`version = 1` -> `2`), then attempt to verify stale Tab 2 (`expectedVersion = 1`) and confirm an immediate conflict error prevents overwrite; inspect the immutable verification diff audit and EHR projection state.

**Acceptance Scenarios**:
1. **Given** a `preliminary` result with `HbA1c = 10.8%`, **When** the clinician reviews, adjusts an OCR typo, and verifies (`final`), **Then** an immutable diff audit stores AI original values vs. human-corrected values, normalized analytes persist for trend queries, critical alerts surface in the Doctor Shift Cockpit and patient alert banner, and Marely HMS EHR projection + clinical nutrition action evaluation dispatch asynchronously.
2. **Given** a verified (`final`) result containing an error discovered later, **When** an authorized clinician amends it (`amended`), **Then** a new versioned verification audit snapshot records the amendment and updates normalized observations and EHR projection idempotently.

---

### User Story 6 - Single-Patient Investigation Dossier, Longitudinal Biomarker Trends & On-Demand PDF Export (Priority: P1)

As a clinician consulting with a patient across months of follow-up visits,  
I want to review all laboratory biomarker trends (grouped chronologically by clinical domain), imaging impressions, other diagnostic reports, and pending orders directly inside the patient's unified clinical dossier, and generate a clean bilingual PDF report export on demand,  
So that longitudinal clinical progress is immediately visible during consultations and shareable with patients or referring doctors only when approved.

**Why this priority**: Transforming static lab PDFs into actionable multi-visit trend matrices directly powers evidence-based nutrition and medical therapy.

**Independent Test**: Verify 3 historical HbA1c and Lipid Profile results across different months for one patient, open their profile Investigations section, inspect the chronological matrix/trend chart without page reloads, and export an approved bilingual clinical summary PDF containing zero unverified (`preliminary`) data.

**Acceptance Scenarios**:
1. **Given** multiple verified lab reports spanning 6 months, **When** the clinician views the patient's Investigations section, **Then** biomarker trends load rapidly sorted chronologically with abnormal flags and deltas, while Imaging and Other reports render cleanly by modality.
2. **Given** an approved (`final`/`amended`) investigation result or selected biomarker trend summary, **When** a clinician triggers on-demand clinical report export, **Then** a bilingual (Arabic/English) printable clinical report generates cleanly while excluding unverified drafts.

---

### Edge Cases

- **Duplicate File Re-Upload**: Uploading the exact same PDF/image file content hash again for the same patient or order is detected and rejected loudly with reference to the existing uploaded record so biomarker charts never double-count results.
- **Multi-Page Photo Bundles**: A patient taking 4 separate phone camera photos of one 4-page commercial lab report can upload them into a single upload session so all pages are processed together under one cohesive result record.
- **AI Rate Limit / Quota Exhaustion**: Exceeding AI provider quota fails fast without immediate client retry loops, logs context for ops monitoring, preserves the uploaded document in `extraction_failed` state, and permits manual entry or deferred workflow retry.
- **Ambiguous Short Tokens & Group Headers**: Unmeasured section headings (e.g., *"Liver Function Tests"*) are never stored as empty analytes, and short abbreviations (e.g., `K`, `Na`, `PT`) require exact or context-qualified matches rather than naive substring matching.
- **Demographics Missing on Patient Record**: When patient age or sex is absent on the patient profile, age/sex-dependent reference bounds evaluate conservatively against lab-printed ranges or fall back to explicit `unevaluated` review status if ambiguous, never silently assuming adult male or female defaults.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST support three strongly separated diagnostic domains: `laboratory` (single and compound multi-analyte observations), `imaging` (modality, body region, findings, conclusion), and `other` (study type, performing center, findings, conclusion).
- **FR-002**: System MUST maintain dynamic, runtime-configurable catalog definitions, sub-analyte schemas, unit conversion rules, age/sex-specific reference ranges, critical panic thresholds, multilingual aliases, and both clinic-global and practitioner-personal multi-domain order panels.
- **FR-003**: System MUST treat all diagnostic orders as external commercial lab/imaging requisitions with bilingual printable order sheets and zero on-site sample collection or lab-bench billing workflows.
- **FR-004**: System MUST integrate into the clinic's existing visual workflow orchestration engine, exposing investigation lifecycle triggers and composable actions (minting upload links, triggering AI extraction, evaluating flags, dispatching critical alerts, synchronizing Marely HMS EHR records, and evaluating clinical nutrition rules).
- **FR-005**: System MUST execute automated document extraction exclusively through the platform's standardized Google Gemini multimodal extraction service using configurable extraction profiles (never hardcoded model names or static test limits) and explicit 3-tier failure classification (`domain`, `infrastructure`, `unexpected`).
- **FR-006**: System MUST validate unit compatibility prior to numerical range evaluation, apply deterministic registered conversions where exact formulas exist, and mark incompatible units or unparseable ranges explicitly as `unit_mismatch` or `unevaluated` (never silently `'normal'`).
- **FR-007**: System MUST preserve explicit ad-hoc ingestion invariants (`orderId = null`, `entryOrigin = 'ad_hoc_external'`) and support retroactive linkage to open clinic orders with full audit logging.
- **FR-008**: System MUST enforce optimistic concurrency (`version`) on mutable orders and results, persist immutable verification diff audits on `final` / `amended` promotion, and index normalized verified analytes for sub-second longitudinal trend retrieval.
- **FR-009**: System MUST provide a zero-PII scoped patient upload portal gated by cryptographic expiring tokens, IP rate limits, magic-byte file verification, and duplicate content-hash protection.
- **FR-010**: System MUST keep all diagnostic results, drafts, alerts, and trend charts clinician-facing within clinic operational views and the unified patient dossier, exposing patient-accessible outputs solely as printable order requisitions and on-demand clinician-exported clinical reports.
- **FR-011**: System MUST enforce strict RBAC permissions across all investigation actions and endpoints, support full Arabic (RTL) and English (LTR) localization, and adhere to the light clinical visual design system.

### Key Entities

- **InvestigationCatalogItem**: Master definition of an orderable test or imaging study (`single`, `compound`, `descriptive`), linked to category, external EHR template reference, and bilingual preparation instructions.
- **InvestigationAnalyteDefinition**: Canonical biomarker parameter belonging to a catalog test, specifying semantic scalar type, canonical unit, and allowed conversion units.
- **InvestigationReferenceRange**: Demographic-aware (`sex`, `ageMinYears`, `ageMaxYears`) normal bounds, qualitative expected values, and critical panic thresholds.
- **InvestigationAlias**: Runtime-extensible Arabic/English/abbreviated synonym mapping external lab naming variants to canonical catalog tests or analyte codes.
- **InvestigationPanelTemplate**: Reusable multi-domain ordering bundle scoped either globally to the clinic or personally to a specific practitioner.
- **InvestigationOrder & InvestigationOrderItem**: Clinician-issued external diagnostic request (`ordered` → `awaiting_document` → `document_uploaded` → `in_review` → `completed` | `cancelled`) containing requested items and printable/dispatch metadata.
- **InvestigationResult**: Modality-discriminated clinical report aggregate (`awaiting_document` → `preliminary` | `extraction_failed` → `final` → `amended`) storing private document attachments, extraction metadata, optimistic `version`, and immutable `VerificationAudit`.
- **InvestigationObservation**: Normalized, indexed row per verified lab analyte (`patientId`, `analyteCode`, `reportedValue`, `reportedUnit`, `numericValue`, `unit`, `refLow`, `refHigh`, `flag`, `observedAt`) powering longitudinal trend matrices and clinical rules.
- **ScopedUploadToken**: Expiring cryptographic upload authorization linked to a patient order without exposing full patient records.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Clinicians can prescribe a multi-domain panel (6+ lab tests and imaging studies) and generate a printable bilingual requisition or WhatsApp upload link in under 30 seconds.
- **SC-002**: Longitudinal biomarker trend queries spanning up to 5 years of verified lab observations for a patient render in under 200ms end-to-end.
- **SC-003**: 100% of incompatible lab units, unparseable reference ranges, and ambiguous test matches are flagged explicitly for clinician review with zero silent `'normal'` misclassifications.
- **SC-004**: 100% of concurrent edits on a draft result are intercepted with an explicit conflict warning without silent data overwrite.
- **SC-005**: Unauthenticated patient upload links expose zero clinical chart details beyond first name and ordered test labels, while rejecting 100% of invalid, expired, rate-exceeded, duplicate-content, or disallowed file types.
- **SC-006**: Adding a new test, sub-analyte, age/sex reference range, lab alias, or doctor order panel requires zero code changes or application redeployments.

---

## Assumptions

- Existing Marely HMS master seeders (`Lab Test Template`, `Lab Test Template Category`, `Clinical Procedure Template`) serve as the initial baseline seed source for the dynamic catalog, enriched locally with bilingual nutrition metadata, aliases, and critical cutoffs.
- Existing clinic messaging providers (WhatsApp / SMS / in-app notifications) and private file storage (`uploadDocumentService`) are reused for upload link delivery and encrypted/private document persistence.
- Unified patient dossier integration extends the existing single-patient workspace (`PatientProfileWorkspace`) rather than introducing fragmented sub-route shells.
