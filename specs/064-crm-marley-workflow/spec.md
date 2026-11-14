# Feature Specification: 064-crm-marley-workflow

**Feature Branch**: `064-crm-marley-workflow`  
**Created**: 2026-11-14  
**Status**: Ready for Implementation  
**Input**: Plan from `nutrishift_crm_marley_workflow_plan.md` (NutriShift Workflow Architecture v2: Dynamic Doctor Routing via ERPNext + 8 Improvements)

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Dynamic Dietitian Routing via ERPNext Assignment Rule & Notifications (Priority: P1) 🎯 MVP

As a clinic administrator and clinical nutrition team,
I want ERPNext to automatically assign new active patients to dietitians using a server-side Round Robin Assignment Rule and dispatch immediate notification emails with deep links,
So that doctor routing is reliable, completely decoupled from n8n code, and dietitians are instantly notified upon assignment.

**Why this priority**:
Doctor assignment in v1 was hardcoded in an n8n Code node and only assigned to an admin account. Moving assignment logic to ERPNext's native `Assignment Rule` enables adding or changing dietitians without touching n8n workflows, while sending email notifications directly to assigned doctors.

**Independent Test**:
Create an active Patient in ERPNext with no explicit assignment. Verify that ERPNext's `Assign Dietitian` rule fires server-side, round-robins between active dietitians (`dr.nada.ahmed@nutri-shift.com` and `0101286655@portal.nutri-shift.com`), assigns the ToDo, and triggers the `New Patient Assigned` email notification to the assigned doctor.

**Acceptance Scenarios**:
1. **Given** the `Assign Dietitian` Assignment Rule configured with active dietitians, **When** a new Patient is created with status `Active`, **Then** ERPNext assigns the patient to the next dietitian in Round Robin order without n8n invoking `frappe.assign_to.add`.
2. **Given** a patient is assigned to a doctor via `_assign`, **When** the `_assign` field value changes, **Then** ERPNext dispatches an email notification containing patient name, mobile number, subscription tier, and direct link to the patient file.
3. **Given** a new dietitian joins the team, **When** the admin adds their email to the Assignment Rule in ERPNext Desk, **Then** patient distribution updates immediately without code deployment or n8n modification.

---

### User Story 2 - ERPNext Online Nutrition Patient Lifecycle State Machine (Priority: P1)

As a clinical nutritionist and clinic coordinator,
I want a formal ERPNext Workflow on the `Patient` DocType representing the online care lifecycle (`New` → `Intake Sent` → `Under Follow-up` → `Graduated` / `Paused`),
So that patient status is tracked accurately across the care pipeline instead of every patient remaining perpetually "Active".

**Why this priority**:
Currently, no ERPNext Workflows exist on `Patient`. Doctors cannot see where a patient stands in the intake and follow-up journey, causing operational blindness.

**Independent Test**:
Create a Patient with initial workflow state `New`. Verify that authorized users with the `Clinical Nutritionist` role can trigger workflow actions (`Start Intake`, `Begin Follow-up`, `Graduate`, `Pause`, `Resume`) and transitions update the `workflow_state` while preserving document editability.

**Acceptance Scenarios**:
1. **Given** a newly ingested patient record, **When** created via the intake pipeline, **Then** the record is assigned `workflow_state: "New"`.
2. **Given** a patient in `New` state, **When** the nutritionist clicks "Start Intake", **Then** the workflow state advances to `Intake Sent`.
3. **Given** a patient in `Intake Sent` state, **When** the assessment is reviewed and follow-up begins, **Then** the action "Begin Follow-up" transitions the state to `Under Follow-up`.
4. **Given** a patient in `Under Follow-up`, **When** the patient finishes their program or pauses subscription, **Then** the respective actions "Graduate" (to `Graduated`) or "Pause" (to `Paused`) are available and execute state transitions.
5. **Given** a patient in `Paused` state, **When** subscription resumes, **Then** the action "Resume" returns the state to `Under Follow-up`.

---

### User Story 3 - Multi-Country Phone Normalizer & Dual-Format Dedup Engine (Priority: P2)

As a data integration system and clinic intake processor,
I want a phone normalization engine that reliably sanitizes Egyptian local (`01x`), Saudi local (`05x`), international E.164, and messy non-digit characters, and queries existing patients by both normalized and raw formats,
So that patients are never duplicated due to formatting inconsistencies (`+201012866559` vs `0101286655`).

**Why this priority**:
Live environment audit showed `Patient.mobile` and `Lead.mobile_no` are not unique, with inconsistent formats stored in the DB. v1 phone cleaning only handled Egypt, mangled Saudi numbers, and failed on international prefixes.

**Independent Test**:
Execute unit tests covering Egyptian numbers (`01012866559`), Saudi numbers (`0512345678`), international formats (`+201012866559`, `+966512345678`), dashed/spaced numbers (`010-1286-6559`), and double-zero prefixes (`002010...`). Verify that dedup queries execute with both normalized E.164 and raw local variations.

**Acceptance Scenarios**:
1. **Given** an Egyptian local mobile `01012866559`, **When** passed to the phone normalizer, **Then** it yields `+201012866559` and raw local `01012866559`.
2. **Given** a Saudi local mobile `0512345678`, **When** passed to the phone normalizer, **Then** it yields `+966512345678` and raw local `0512345678`.
3. **Given** an incoming assessment for a phone stored in ERPNext as `0101286655`, **When** the dedup query runs with dual filters `[["mobile","=","+201012866559"]]` OR `[["mobile","=","01012866559"]]`, **Then** it accurately matches the existing record and prevents duplicate patient creation.

---

### User Story 4 - Marley Webhook Pipeline Refactor & Existing Patient Medical Data Update (Priority: P2)

As a clinical dietitian,
I want the assessment webhook pipeline to update existing patient medical history, allergies, and occupation when a returning patient submits a new form, and write back identifiers to Google Sheets,
So that re-assessments enrich existing patient records instead of silently dropping medical data.

**Why this priority**:
In v1, if a patient already existed, the workflow took the `true` branch, retrieved the ID, but completely discarded all latest assessment vitals, medical history, allergies, and occupation.

**Independent Test**:
Trigger the assessment webhook for an existing patient with updated allergies and medical history. Verify `PUT /api/resource/Patient/{id}` updates `medical_history`, `allergies`, and `occupation`, creates a new `Clinical Note`, and updates the Google Sheet row with `Patient_ID` and `Customer_ID`.

**Acceptance Scenarios**:
1. **Given** an existing patient submitting an assessment, **When** the patient is resolved via phone or email, **Then** the workflow updates the patient record with latest medical history, allergies, and occupation.
2. **Given** an existing or newly created patient, **When** assessment data is processed, **Then** a `Clinical Note` is generated in ERPNext linked to the patient with full vital signs and assessment answers.
3. **Given** the patient creation or update completes, **When** ERPNext returns the document IDs, **Then** the Google Sheet row is updated with `Patient_ID` and linked `Customer_ID`.
4. **Given** the refactored pipeline, **When** inspecting the n8n workflow nodes, **Then** `Assign_Patient_to_Doctor_Desk` is removed and normalization nodes do not hardcode doctor assignments.

---

### User Story 5 - Lead Status Lifecycle Synchronization (Priority: P3)

As a CRM manager,
I want Lead records to follow ERPNext's valid status lifecycle (`Lead` → `Interested` → `Converted`) across registration and assessment stages,
So that lead conversions match native ERPNext sales workflows without throwing 400 Bad Request errors.

**Why this priority**:
v1 attempted to set Lead status to `"Qualified"`, which is invalid in the live ERPNext instance and throws validation errors.

**Independent Test**:
Process a Zite registration webhook and verify Lead is created with status `Lead`. Process subsequent assessment completion and verify Lead updates to `Interested`. Once Patient creation completes, verify Lead updates to `Converted`.

**Acceptance Scenarios**:
1. **Given** a new lead registration from Zite, **When** ingested, **Then** the Lead is created in ERPNext with status `Lead`.
2. **Given** a lead submitting an assessment, **When** assessment processing begins, **Then** the Lead status is updated to `Interested`.
3. **Given** successful creation or linkage of a Patient and Customer, **When** the workflow completes, **Then** the Lead status is updated to `Converted`.

---

### User Story 6 - Webhook Idempotency & Intake Dedup Guard (Priority: P3)

As a system engineer,
I want the intake pipeline to compute a deterministic deduplication hash (`MD5(normalized_phone + email + submission_date)`) stored in a custom field `custom_intake_hash` on `Patient`,
So that duplicate webhook deliveries (retries, accidental double submits) do not produce duplicate patients or duplicate clinical notes.

**Why this priority**:
Webhooks from Google Sheets or Zite can fire multiple times during network jitter or retries. Without an idempotency guard, duplicate patients and notes pollute the EHR.

**Independent Test**:
Submit the exact same assessment webhook payload twice. Verify the first creates the patient with `custom_intake_hash`, and the second matches the hash and cleanly skips patient/note creation.

**Acceptance Scenarios**:
1. **Given** a custom field `custom_intake_hash` (Data, unique, hidden) on DocType `Patient`, **When** n8n or portal processes an intake, **Then** it computes `MD5(normalized_phone + email + submission_date)` as `dedup_key`.
2. **Given** an incoming webhook with an already-processed `dedup_key`, **When** queried against `GET /api/resource/Patient?filters=[["custom_intake_hash","=","<hash>"]]`, **Then** the workflow halts creation, returns existing identifiers, and avoids duplicate writes.

---

### User Story 7 - Legacy Patient Mobile Number One-Time Migration (Priority: P3)

As a database administrator,
I want a safe, idempotent migration script to scan all existing ERPNext `Patient` and `Lead` records, normalize un-prefixed local numbers to E.164, and log all updates,
So that existing data inconsistency (`+201012866559` vs `0101286655`) is resolved at the source.

**Why this priority**:
Inconsistent phone formats in existing ERPNext records cause lookup misses and degrade match rates.

**Independent Test**:
Run the migration script in dry-run mode to inspect affected records, then execute live migration; verify all `Patient.mobile` and `Lead.mobile_no` records conform to canonical E.164.

**Acceptance Scenarios**:
1. **Given** existing `Patient` records with raw local numbers (`010...` or `05...`), **When** the migration script runs, **Then** each record is updated to its canonical E.164 equivalent (`+2010...`, `+9665...`).
2. **Given** existing records already in E.164 or invalid, **When** processed, **Then** valid records are untouched and malformed numbers are logged to a report without crashing the migration.

---

## Edge Cases

- **Doctor Availability**: What if one of the dietitians in the Round Robin rule is disabled or on leave? ERPNext Assignment Rules automatically skip disabled users.
- **Multiple Phones in Single Submission**: When a user inputs international format with spaces or brackets (e.g., `+20 (10) 1286-6559`), non-digit stripping must preserve the leading `+` without corrupting the country code.
- **Simultaneous Webhooks (Race Condition)**: Handled by unique constraint on `custom_intake_hash` at ERPNext DocType level; the second write fails gracefully and falls back to existing record retrieval.
- **Lead Does Not Exist on Assessment**: If an assessment arrives for someone who never registered as a Lead, skip the Lead update step gracefully and proceed directly to Customer/Patient creation.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST update ERPNext Assignment Rule `Assign Dietitian` to include dietitians (`dr.nada.ahmed@nutri-shift.com`, `0101286655@portal.nutri-shift.com`) with `Round Robin` rule and remove admin account `nutrishift1@gmail.com`.
- **FR-002**: System MUST register Workflow States (`New`, `Intake Sent`, `Under Follow-up`, `Graduated`, `Paused`) and configure Workflow `Online Nutrition Patient Lifecycle` on `Patient` DocType in ERPNext.
- **FR-003**: System MUST create an ERPNext Notification on `Patient` DocType triggering on `value_changed: _assign` to send email alerts to assigned doctors with patient links.
- **FR-004**: System MUST implement a multi-country phone normalizer supporting Egypt, Saudi Arabia, international E.164, and raw local variations.
- **FR-005**: System MUST query ERPNext for existing patients using dual-format phone filters (normalized E.164 and raw local).
- **FR-006**: System MUST update existing patient medical history, allergies, and occupation upon receiving subsequent assessments.
- **FR-007**: System MUST use valid ERPNext Lead statuses: `Lead` for new leads, `Interested` after assessment, and `Converted` upon patient creation.
- **FR-008**: System MUST provision a custom field `custom_intake_hash` on `Patient` and enforce dedup hash checks before creation.
- **FR-009**: System MUST remove hardcoded doctor assignments from the n8n assessment workflow and delete `Assign_Patient_to_Doctor_Desk`.
- **FR-010**: System MUST provide an idempotent data migration script to normalize existing `Patient.mobile` and `Lead.mobile_no` records.

### Key Entities

- **Assignment Rule (`Assign Dietitian`)**: ERPNext DocType governing round-robin dietitian distribution for `Patient`.
- **Workflow & Workflow State (`Online Nutrition Patient Lifecycle`)**: State machine controlling patient progression from intake to graduation.
- **Notification (`New Patient Assigned`)**: Frappe notification engine emailing dietitians upon assignment.
- **Custom Field (`custom_intake_hash`)**: Unique indexed field on `Patient` storing intake idempotency key.
- **Phone Normalizer**: Pure utility function delivering canonical E.164 and raw local variants.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of newly created active patients are automatically assigned to clinical dietitians via ERPNext native Round Robin without n8n script execution.
- **SC-002**: Assigned dietitians receive automated email notification within 15 seconds of patient assignment with direct desk link.
- **SC-003**: 0% duplicate patient records created when identical assessment webhooks are delivered concurrently or sequentially.
- **SC-004**: Phone normalizer achieves 100% test coverage across Egyptian, Saudi, and international test fixtures.
- **SC-005**: Existing patient assessments correctly update `medical_history`, `allergies`, and `occupation` without data loss.
- **SC-006**: Full verification suite passes: `pnpm lint && pnpm type-check && pnpm test && pnpm build`.

---

## Assumptions

- ERPNext Healthcare v15 instance is accessible at `https://erpn.nutri-shift.com` with API key/secret configured in environment variables.
- Target doctors (`dr.nada.ahmed@nutri-shift.com` and `0101286655@portal.nutri-shift.com`) have active user accounts and the `Clinical Nutritionist` role in ERPNext.
- The n8n instance or API route handles incoming Google Sheets / Zite webhooks and calls ERPNext REST API.
- All ERPNext custom fields follow the non-destructive `custom_*` prefix per Constitution Principle IV.
