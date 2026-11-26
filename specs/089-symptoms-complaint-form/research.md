# Phase 0: Research & Technical Decisions — 3-Symptoms Complaint Form Integration

**Feature**: `089-symptoms-complaint-form`  
**Date**: 2026-11-22  
**Status**: Completed  

---

## Unknowns & Clarifications Resolved

### 1. Form Identifier & Custom Slug Handling
- **Question**: How should the system reference the Fillout form if the clinic changes the Fillout URL slug or form ID?
- **Decision**: Define default form ID as `'3-symptoms-complain-form'` with base URL `'https://forms.fillout.com/t/3-symptoms-complain-form'` in code seed and MariaDB migration.
- **Rationale**: Nutrishift's assessment system uses a dual-layer registration:
  1. Declarative seed in [seed-catalog.ts](file:///c:/wamp64/www/Nutrishift-Portal/src/config/forms/seed-catalog.ts).
  2. Durable DB catalog in `assessment_forms` table with runtime editing in `/admin/settings/assessments/forms`.
  If the clinic uses a custom Fillout hash (e.g. `forms.fillout.com/t/abc123xyz`), administrators can update the form URL in the admin UI, and `ingestAssessmentAction` will match incoming webhooks by `formId`.
- **Alternatives Considered**: Hardcoding the URL inline in code (rejected: violates Constitution Principle II).

### 2. Schema Adaptation & Field Extraction Pattern
- **Question**: Should the 3-symptoms form rely on `GenericQaSchemaAdapter` or a dedicated `SymptomsComplaintSchemaAdapter`?
- **Decision**: Implement a dedicated `SymptomsComplaintSchemaAdapter` registered under key `'symptoms_complaint_v1'` in [FormSchemaAdapterRegistry](file:///c:/wamp64/www/Nutrishift-Portal/src/config/forms/registry.ts).
- **Rationale**: 
  - `GenericQaSchemaAdapter` merely dumps key-value pairs without clinical normalization.
  - Patients filling a 3-symptoms complaint form submit up to 3 discrete complaints (Primary, Secondary, Tertiary), each with description, severity (1–10 or mild/moderate/severe), onset/duration, and aggravating factors.
  - A dedicated adapter extracts a normalized `ChiefComplaintItem[]` array in `sections.chiefComplaints`, allowing the UI (e.g. patient dossier, clinical action rules, and consultation notes) to query structured symptom cards.
  - In addition, it extracts any vitals (weight, height, BP) if captured in the form.
- **Alternatives Considered**:
  - Reusing `FilloutEvu5SnvQzausAdapter`: Rejected, as `evu5SnvQzaus` is a 100+ question comprehensive intake with deep nutrition history.

### 3. Webhook Pipeline & Ingestion Compatibility
- **Question**: Does this form require a new webhook endpoint or does it use the existing `/api/webhooks/assessments` route?
- **Decision**: Use the existing `/api/webhooks/assessments` endpoint.
- **Rationale**: The endpoint is already designed for multi-form ingestion:
  - Signature verification (`verifyFilloutWebhookRequest`) works for all Fillout forms under the clinic's account.
  - MariaDB deduplication (`existsByExternalSubmissionId`) prevents duplicate submissions across any form.
  - Redis distributed locking (`assessment:lock:<submissionId>`) provides race condition prevention.
  - Ingestion action dynamically resolves the form definition and schema adapter from `FormSchemaAdapterRegistry`.
- **Alternatives Considered**: Creating a dedicated `/api/webhooks/symptoms-complaint` endpoint (rejected: introduces code duplication and bypasses centralized assessment ledger auditing).

### 4. ERPNext Synchronization
- **Question**: How should 3-symptoms complaints project to ERPNext `Patient Assessment`?
- **Decision**: The projector formats the 3 complaints into structured Markdown/HTML in the clinical assessment notes and sets `assessment_template = 'Nutrition Assessment Template'` or a specialized template if configured.
- **Rationale**: Constitution Principle IV mandates non-destructive integration with vendor systems. ERPNext's `Patient Assessment` standard DocType has a text summary/notes field. Formatting the extracted complaints cleanly into the assessment notes preserves standard ERPNext behavior without requiring breaking schema migrations on the ERPNext server.
- **Alternatives Considered**: Custom child table in ERPNext DocType (rejected: requires modifying ERPNext core DocTypes or running custom doctype migrations on Frappe bench).

### 5. Assignment Rules & Dispatch Automation
- **Question**: When should this form be dispatched or attached?
- **Decision**: Seed an assignment rule in `assessment_assignment_rules`:
  - `rule_name`: `شكاوى وأعراض المتابعة (3 أشكال) — إرفاق في القائمة وإرسال يدوي أو مع المتابعات`
  - `assignment_mode`: `auto_attach_manual_send`
  - `match_scope`: `service_type`
  - `match_value`: `follow_up`
  - `priority`: 35
- **Rationale**: Follow-up appointments and focused care sessions are the primary context where 3-symptoms forms are requested. Auto-attaching the form allows the receptionist or dietitian to review it in `AppointmentAssessmentsModal` and send the WhatsApp link with one click.
