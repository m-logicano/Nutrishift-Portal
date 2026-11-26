# Feature Specification: 3-Symptoms Complaint Fillout Form Integration

**Feature Branch**: `089-symptoms-complaint-form`  
**Created**: 2026-11-22  
**Status**: Draft  
**Input**: User request: "check 3-symtoms-complain-form- on fillout has it registerd to nutrioshift portal in smae pathway like primary assemsnt ?"

---

## Background & Problem Statement

Nutrishift Portal currently has a robust assessment ingestion pipeline for the primary comprehensive intake (`evu5SnvQzaus`), a native internal intake (`nutrishift-internal-intake`), and a 72-hour food recall form (`nutrishift-food-recall-72h`). 

However, patients reporting mid-treatment or presenting for focused consultations frequently complete a specialized **"3-Symptoms / Chief Complaints Form"** on Fillout (e.g. `3-symptoms-complain-form`). This form is currently **not registered** in the portal's form catalog (`assessment_forms`), has no dedicated schema adapter in `src/config/forms/registry.ts`, has no assignment rules in `assessment_assignment_rules`, and is not linked to appointment dispatches or ERPNext EHR synchronization.

This feature establishes parity for the 3-Symptoms Complaint Form, onboarding it into the same declarative, fail-loud assessment pathway as the Primary Assessment.

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Declarative Form Registration & Catalog Seeding (Priority: P1)

As a clinic administrator or clinical supervisor,  
I want the 3-Symptoms Complaint Fillout form registered in the portal catalog and database,  
So that it is recognized across the portal, visible in Admin Settings, and selectable for appointment dispatches.

**Why this priority**:
Prerequisite for all downstream workflows. Without catalog registration, incoming webhooks are unrecognized and appointments cannot dispatch or track this form.

**Independent Test**:
Run migration and seed script, then inspect `/admin/settings/assessments/forms` and `assessment_forms` table to verify `3-symptoms-complain-form` appears with platform `fillout`, active status, and prefilled URL parameters (`code`, `appointment`, `phone`, `name`).

**Acceptance Scenarios**:
1. **Given** a clean database migration, **When** migration 042 runs, **Then** `3-symptoms-complain-form` is inserted into `assessment_forms` with platform `'fillout'`, `schema_adapter_key = 'symptoms_complaint_v1'`, and default URL parameter keys (`code`, `appointment`, `phone`, `name`).
2. **Given** `src/config/forms/seed-catalog.ts`, **When** the application bootstraps, **Then** `SEEDED_ASSESSMENT_FORMS` includes the 3-Symptoms Complaint form definition.
3. **Given** the Admin Assessment Forms view (`/admin/settings/assessments/forms`), **When** viewing the catalog, **Then** the form is displayed with its Arabic and English titles and an active toggle.

---

### User Story 2 - Dedicated Schema Adapter & Clinical Extraction (Priority: P1)

As a clinical dietitian or physician,  
I want submissions from the 3-Symptoms Complaint form to be parsed into structured clinical complaints,  
So that chief complaints, severity, duration, and aggravating factors are cleanly extracted rather than dumped as raw unmapped text.

**Why this priority**:
Ensures high clinical value in the patient dossier. Doctors need structured chief complaints, severity ratings, and onset timelines visible in the patient chart.

**Independent Test**:
Feed a sample webhook payload containing 3 symptoms to `SymptomsComplaintSchemaAdapter` and verify that `extractSections` outputs normalized `chiefComplaints` with symptom titles, severity scores (1–10), durations, and triggers.

**Acceptance Scenarios**:
1. **Given** a Fillout submission with 3 complaints (e.g. Bloating, Fatigue, Migraine), **When** parsed by `SymptomsComplaintSchemaAdapter`, **Then** the output contains structured objects in `sections.chiefComplaints` with `symptom`, `severity`, `duration`, and `notes`.
2. **Given** a submission with baseline vitals (e.g. current weight or blood pressure if captured), **When** parsed, **Then** vitals are extracted through the standard `extractVitals` interface.
3. **Given** `formSchemaAdapterRegistry`, **When** `resolve('symptoms_complaint_v1')` is called, **Then** the adapter is returned; if an unknown key is provided, it falls back to `generic_qa_v1`.

---

### User Story 3 - Webhook Ingestion, Deduplication & ERPNext Sync (Priority: P1)

As the clinical operations system,  
I want Fillout webhooks for the 3-Symptoms Complaint form to be ingested via `/api/webhooks/assessments`,  
So that submissions are verified, deduplicated, linked to patient appointments, and synchronized to ERPNext in real time.

**Why this priority**:
Completes the end-to-end ingestion pipeline identical to the primary assessment, ensuring zero data loss and automated EHR synchronization.

**Independent Test**:
Send a mock signed POST to `/api/webhooks/assessments` with `formId: '3-symptoms-complain-form'` and verify:
- HMAC/secret verification succeeds.
- Duplicate submission ID returns idempotency acknowledgment.
- Record is created in `patient_assessments`.
- Patient identity is resolved from URL parameters.
- Projector syncs complaints to ERPNext `Patient Assessment`.

**Acceptance Scenarios**:
1. **Given** a POST request to `/api/webhooks/assessments` with `formId = '3-symptoms-complain-form'`, **When** secret and payload are valid, **Then** HTTP 200 is returned with `assessmentId` and status `'Submitted'`.
2. **Given** an appointment ID in the submission's `urlParameters`, **When** ingested, **Then** `appointment_assessment_dispatches` is updated to link the submission to that appointment.
3. **Given** a resolved patient, **When** the assessment is projected to ERPNext, **Then** ERPNext `Patient Assessment` record is created or updated with the 3 symptoms documented in the clinical summary/notes.

---

### User Story 4 - Dynamic Assignment Rules & Clinic Desk Dispatch (Priority: P2)

As a receptionist or clinical care coordinator,  
I want to dispatch the 3-Symptoms Complaint form link directly from the appointment modal or have it auto-attached to follow-up visits,  
So that patients receive a WhatsApp/SMS link prefilled with their identity parameters before consultation.

**Why this priority**:
Enables clinical staff to request symptom tracking on demand or automatically for follow-up visits without manual copy-pasting.

**Independent Test**:
Open `AppointmentAssessmentsModal` for a patient appointment, select the 3-Symptoms form, and verify the generated URL has the format `https://forms.fillout.com/t/<formId>?code=PAT-XXX&appointment=APT-XXX&phone=010...&name=...`.

**Acceptance Scenarios**:
1. **Given** an appointment in `AppointmentsDeskManager`, **When** opening the assessments modal, **Then** the 3-Symptoms form appears as an available form to dispatch.
2. **Given** a follow-up appointment is created, **When** assignment rules run, **Then** the rule `rule_seed_symptoms_follow_up_attach` automatically attaches the form to the appointment.
3. **Given** staff clicks "Send WhatsApp Link", **When** dispatched, **Then** the link contains prefilled `code`, `appointment`, `phone`, and `name` query parameters.

---

## Edge Cases

- **Missing Patient Parameters**: If a patient fills the form directly without `code` or `appointment` parameters, `resolvePatientIdentity` flags `CONFLICT_UNREGISTERED` or `CONFLICT_AMBIGUOUS` and holds the assessment in the review queue without failing loudly or crashing the webhook.
- **Partial Complaints (1 or 2 instead of 3)**: The schema adapter must cleanly handle cases where the patient reports fewer than 3 symptoms without throwing null reference errors.
- **Replay & Concurrency**: Redis lock prefix `assessment:lock:<submissionId>` prevents duplicate ingestion within the lock window, and MariaDB durable index prevents duplicate insertion on retries.
- **Form ID Customization**: If the clinic uses a custom Fillout form hash (e.g. `s7YwK9...`), the form ID must be configurable in both code config and database catalog without requiring hardcoded route rewrites.

---

## Functional Requirements

- **FR-001**: System MUST register `3-symptoms-complain-form` in `assessment_forms` via database migration `042-seed-3-symptoms-complaint-form-and-rules.sql` and `src/config/forms/seed-catalog.ts`.
- **FR-002**: System MUST implement `SymptomsComplaintSchemaAdapter` with `schemaAdapterKey = 'symptoms_complaint_v1'` and register it in `FormSchemaAdapterRegistry`.
- **FR-003**: System MUST extract up to 3 symptoms/complaints, including symptom description, severity rating, duration, and notes into `sections.chiefComplaints`.
- **FR-004**: System MUST accept and ingest webhook payloads for `3-symptoms-complain-form` through `/api/webhooks/assessments` using the existing fail-closed signature verification.
- **FR-005**: System MUST seed an assignment rule in `assessment_assignment_rules` enabling automatic attachment or manual dispatch for follow-up appointments.
- **FR-006**: System MUST project the structured symptoms into ERPNext `Patient Assessment` records without breaking upstream doctype contracts.
- **FR-007**: System MUST provide centralized Arabic and English copy in `src/copy/assessments.*.ts` for form title, description, and complaints section badges.
