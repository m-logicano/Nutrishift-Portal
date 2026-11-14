# Phase 1 Data Model: Assessment Pathway Fixes (`057`)

**Feature Branch**: `057-assessment-pathway-fixes`  
**Spec**: [`spec.md`](./spec.md)  
**Research**: [`research.md`](./research.md)

---

## 1. MariaDB Operational Entities (`034-create-patient-assessments-table.sql`)

> **Datetime Invariant (Constitution Persistence Rule)**: All `DATETIME` fields store Cairo local strings (`YYYY-MM-DD HH:mm:ss`) formatted via `@/server/db/schema` (`formatMariaDbDateTime`). ISO strings with `T`/`Z` are prohibited in SQL writes.

### 1.1 `appointment_assessment_dispatches`

Tracks link generation and omnichannel dispatch per booked `Patient Appointment`. One canonical dispatch row per `appointment_id`.

| Field | Type / Constraint | Nullable | Description |
|---|---|---|---|
| `id` | `CHAR(36)` PK | No | UUID primary key |
| `appointment_id` | `VARCHAR(140)` UNIQUE | No | ERPNext `Patient Appointment.name` |
| `patient_id` | `VARCHAR(140)` INDEX | No | ERPNext `Patient.name` (code used in `&code=...`) |
| `patient_name` | `VARCHAR(255)` | No | Display name encoded into URL (`&name=...`) |
| `patient_phone` | `VARCHAR(64)` | Yes | Normalized E.164/Egyptian mobile sent via `&phone=...` |
| `patient_email` | `VARCHAR(255)` | Yes | Real patient email (`null` or stored raw but marked skipped if `*@portal.nutri-shift.com`) |
| `form_id` | `VARCHAR(64)` | No | Fillout form ID (e.g., `'evu5SnvQzaus'`) |
| `assessment_url` | `TEXT` | No | Personalized hydrated Fillout survey URL |
| `primary_channel` | `ENUM('whatsapp','email')` | No | Preferred initial delivery channel |
| `dispatch_status` | `ENUM('pending','sent','partial','skipped_no_provider','failed')` | No | Aggregate delivery status for UI & telemetry |
| `channel_results_json` | `JSON` | No | Per-channel outcome `{ whatsapp?: { status, messageId?, error? }, email?: { status, reason? } }` |
| `provider_message_id` | `VARCHAR(140)` | Yes | Primary provider tracking ID (e.g., Evolution / Meta / Communication log ID) |
| `attempt_count` | `INT` DEFAULT `0` | No | Incrementing dispatch attempt counter |
| `last_error` | `TEXT` | Yes | Explicit failure reason surfaced to reception/admin |
| `submitted_assessment_id` | `CHAR(36)` | Yes | Linked `patient_assessments.id` once patient submits form |
| `last_dispatched_at` | `DATETIME` | Yes | Timestamp of last attempted delivery |
| `created_at` | `DATETIME` | No | Row creation timestamp |
| `updated_at` | `DATETIME` | No | Last update timestamp |

**Indexes**:
- `UNIQUE uq_dispatch_appointment (appointment_id)`
- `INDEX idx_dispatch_patient (patient_id, created_at)`
- `INDEX idx_dispatch_status (dispatch_status, created_at)`

---

### 1.2 `patient_assessments`

Authoritative clinical intake & conflict ledger storing all 4 Fillout submission layers, clinical red flags, conflict state, optimistic lock version, and ERPNext multi-target sync telemetry. Supports `patient_id = NULL` so unresolved submissions never crash.

| Field | Type / Constraint | Nullable | Description |
|---|---|---|---|
| `id` | `CHAR(36)` PK | No | UUID primary key |
| `external_submission_id` | `VARCHAR(140)` UNIQUE | No | Fillout `submissionId` (idempotency anchor) |
| `form_id` | `VARCHAR(64)` | No | Fillout `formId` (e.g., `'evu5SnvQzaus'`) |
| `appointment_id` | `VARCHAR(140)` INDEX | Yes | Cross-checked `Patient Appointment.name` from URL param |
| `dispatch_id` | `CHAR(36)` | Yes | Optional FK reference to `appointment_assessment_dispatches.id` |
| `patient_id` | `VARCHAR(140)` INDEX | Yes | Linked ERPNext `Patient.name` (`NULL` when status is `'Conflict'` due to missing/ambiguous patient) |
| `patient_name_submitted` | `VARCHAR(255)` | Yes | Full name entered/passed in webhook |
| `patient_phone_submitted` | `VARCHAR(64)` INDEX | Yes | Submitted Egyptian phone (normalized when valid) |
| `patient_email_submitted` | `VARCHAR(255)` | Yes | Submitted email address |
| `status` | `ENUM('Submitted','In_Review','Approved','Archived','Conflict')` | No | Operational clinical workflow state |
| `modality` | `ENUM('online-care','physical-clinic','unassigned')` | No | Derived from linked appointment's `custom_modality` or `'unassigned'` for unlinked conflicts |
| `assessment_type` | `ENUM('intake','weekly_checkin','monthly_reassessment')` | No | Default `'intake'` |
| `identity_tier` | `VARCHAR(64)` | No | Identity resolution outcome (`RESOLVED_EXACT_CODE`, `RESOLVED_PHONE_MATCH`, `CONFLICT_*`) |
| `conflict_reason` | `VARCHAR(128)` | Yes | Machine/human conflict reason code (`CONFLICT_UNREGISTERED`, `CONFLICT_AMBIGUOUS_PHONE`, `CONFLICT_CANCELLED`, `CONFLICT_TAMPERED`, `APPOINTMENT_NOT_FOUND`) |
| `warnings_json` | `JSON` | No | Array of explicit warnings (`string[]`) surfaced during resolution or vital extraction |
| `vitals_json` | `JSON` | No | `AssessmentVitals`: `weightKg`, `heightCm`, `bmi`, `age`, `gender` |
| `clinical_flags_json` | `JSON` | No | Boolean + note alerts (`hasChronicDiseases`, `hasMedications`, `hasAllergies`, `isPregnantOrLactating`) |
| `sections_json` | `JSON` | No | Structured 6-section response payload (`personal`, `family`, `medical`, `foodPreferences`, `dietaryHabits`, `obesityActivity`) |
| `raw_unmapped_json` | `JSON` | No | Unmapped Fillout questions (`{ id, name, type, value }[]`) ensuring zero data loss before live widget IDs are finalized |
| `sync_status_json` | `JSON` | No | Multi-target sync ledger (`{ mariadb, erpnext_assessment, erpnext_vitals }` with timestamps & errors) |
| `erpnext_assessment_name` | `VARCHAR(140)` | Yes | Created ERPNext `Patient Assessment.name` once synced |
| `erpnext_vitals_name` | `VARCHAR(140)` | Yes | Created ERPNext `Vital Signs.name` once weight/height synced |
| `staff_notes` | `TEXT` | Yes | Dietitian/admin clinical review or conflict resolution note |
| `reviewed_by` | `VARCHAR(140)` | Yes | Authenticated staff identifier who last transitioned review/conflict state |
| `reviewed_at` | `DATETIME` | Yes | Timestamp of clinical approval or conflict resolution |
| `version` | `INT` DEFAULT `1` | No | Optimistic locking counter (`WHERE id = ? AND version = ?`) |
| `submitted_at` | `DATETIME` | No | Fillout submission timestamp normalized to Cairo time |
| `created_at` | `DATETIME` | No | Row creation timestamp |
| `updated_at` | `DATETIME` | No | Last modification timestamp |

**Indexes**:
- `UNIQUE uq_assessment_submission (external_submission_id)`
- `INDEX idx_assessment_queue (status, modality, submitted_at)`
- `INDEX idx_assessment_patient (patient_id, submitted_at)`
- `INDEX idx_assessment_appointment (appointment_id)`

---

## 2. Additive Extensions to Existing Domain Shapes

1. **Booking Confirmation (`bookAppointment()` return shape)**:
   - Additive fields only (preserves existing consumers):
     - `assessmentUrl: string` (hydrated URL always computed on successful booking)
     - `assessmentDispatchStatus: DispatchStatus` (`'pending' | 'sent' | 'partial' | 'skipped_no_provider' | 'failed'`)
   - Surfaced cleanly by:
     - `receptionBookAppointmentAction()` (`src/actions/admin.ts`)
     - `bookAppointmentAction()` (`src/actions/appointments.ts`)
     - `publicBookAppointmentAction()` (`src/actions/public-booking.ts`)

2. **Patient Profile & Queue Read Models**:
   - `CareAssessmentListItem` (in `src/actions/care.ts` / `AssessmentsQueueView`) reads `status`, `vitals_json` (`weightKg`, `bmi`), `clinical_flags_json`, `conflict_reason`, `warnings_json`, `appointment_id`, `sync_status_json`, and `version` directly from `patient_assessments` (joined/enriched with ERPNext Patient names/practitioners when needed), eliminating HTTP 417 risks on ERPNext `Patient Assessment`.

3. **ERPNext Multi-Target Sync Projection (`sync_status_json`)**:
   - **Target 1 (`mariadb`)**: Always `synced` inside the initial ingestion transaction.
   - **Target 2 (`erpnext_assessment`)**: Synced via verified Frappe fields (`patient`, `assessment_datetime`, `assessment_template`, `assessment_description` summary containing core clinical snapshot) whenever `patient_id` is bound and not already synced.
   - **Target 3 (`erpnext_vitals`)**: Synced to ERPNext `Vital Signs` (`patient`, `signs_date`, `signs_time`, `weight`, `height`, `bmi`) whenever `patient_id` is bound and `weightKg` or `heightCm` exists and not already synced.

---

## 3. Lifecycle State Transitions

### 3.1 Dispatch Lifecycle (`appointment_assessment_dispatches`)
- `pending` → Initialized right after `Patient Appointment` creation; URL stored immediately.
- `pending` → `sent` when at least one real channel succeeds (e.g., WhatsApp dispatched, email skipped as synthetic).
- `pending` → `partial` when one requested channel succeeds (WhatsApp) and another fails (real email error).
- `pending` → `skipped_no_provider` when neither WhatsApp provider nor real email recipient/provider exists (never silent `sent`).
- `pending` / `failed` → `sent` on explicit staff manual retry (`dispatchAssessmentLinkAction`).

### 3.2 Assessment & Conflict Lifecycle (`patient_assessments`)
- **Tier 1 / Tier 2 clean match**: Enters as `Submitted`; ERPNext `Vital Signs` + `Patient Assessment` targets attempt immediate sync.
- **Unresolved / Conflict (`Tier 3`, cancelled appointment, missing appointment cross-check, or parameter mismatch)**: Enters as `Conflict` with `erpnext_assessment = 'skipped_conflict'` and `erpnext_vitals = 'skipped_conflict'`.
- **Conflict Resolution (`resolveAssessmentConflictAction`)**:
  - Acquires `version` check (`WHERE id = ? AND version = ?`).
  - Binds `patient_id`, sets `status = 'Submitted'`, appends `staff_notes`, records `reviewed_by` + `reviewed_at`.
  - Runs idempotent backfill for `erpnext_vitals` (if vitals exist) and `erpnext_assessment`.
- **Clinical Review (`transitionAssessmentStatusAction` / `approveAssessmentAction`)**:
  - Validates optimistic `version`.
  - Transitions `Submitted` → `In_Review` → `Approved` → `Archived`.
  - Rejects invalid transitions (e.g., approving an unresolved `'Conflict'` without binding `patient_id`) loudly.
