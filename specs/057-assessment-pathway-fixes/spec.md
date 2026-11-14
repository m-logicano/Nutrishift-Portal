# Feature Specification: End-to-End Appointment-to-Assessment Dispatch, Webhook Reliability, Persistent Ledger & Unified Review UI

**Feature Branch**: `057-assessment-pathway-fixes`  
**Created**: 2026-11-11  
**Status**: Ready for Planning  
**Predecessor**: [`specs/049-patient-assessment-system`](../049-patient-assessment-system/spec.md)  
**Target Surfaces**:
- Appointment Booking Engine & Actions (`book-appointment.action.ts`, `reschedule-appointment.action.ts`, `process-no-shows.job.ts`, `src/actions/admin.ts`, `src/actions/appointments.ts`, `src/actions/public-booking.ts`)
- Booking & Patient UI Surfaces (`BookingSuccessView.tsx`, `AppointmentsDirectory.tsx`, `PatientAppointmentsList.tsx`, `PublicBookingWizard.tsx`, `AppointmentBookingModal.tsx`, `AppointmentsWidget.tsx`, `CustomerWelcomeHub.tsx`)
- Assessment Dispatch & Notifications (`dispatch-assessment-link.service.ts`, `appointment-scheduled.listener.ts`, `src/modules/notifications/*`, `src/modules/communications/*`, `src/lib/queue/workers.ts`)
- Webhook & Ingestion Pipeline (`src/app/api/webhooks/assessments/route.ts`, `ingest-assessment.action.ts`, `resolve-patient-identity.ts`, `resolve-conflict.action.ts`, `evu5SnvQzaus.config.ts`)
- Admin Assessment Review & Patient Chart (`src/app/admin/online-care/assessments/*`, `src/app/admin/clinic-care/assessments/page.tsx`, `src/app/admin/patients/[id]/*`, `AssessmentsQueueView.tsx`, `ConflictResolutionDialog.tsx`)

---

## 1. Problem Context & Traceability

An end-to-end codebase & user-journey audit against Spec `049-patient-assessment-system` revealed ten concrete breaks preventing the booking → assessment → response → doctor review loop from functioning reliably:

1. **Booking Confirmation Never Triggers Assessment Dispatch**: `bookAppointment()` creates the ERPNext `Patient Appointment` and queues an email `appointment_reminder`, but never builds or returns `assessmentUrl`, never calls `onAppointmentScheduledListener()`, and never notifies WhatsApp or the patient's mobile number. `onAppointmentScheduledListener()` has zero callers in `src/`.
2. **Assessment Dispatcher Is a Stub (`console.log`)**: `AssessmentDispatcherService.dispatchAssessmentInvitation()` logs to stdout instead of calling `CommunicationService` or the BullMQ notification pipeline.
3. **Notification Template Variable & Link Bugs**: `TEMPLATES.appointment_reminder` renders `{{queueToken}}` while `bookAppointment()` and `rescheduleAppointment()` pass `bookingSequenceNumber`; neither booking notifications nor any dedicated invitation template contain the hydrated Fillout link; synthetic fallback emails (`*@portal.nutri-shift.com`) are queued without checking channel reachability.
4. **Zero UI Affordances to Copy or Send Hydrated Links**: `BookingSuccessView`, `QuickAppointmentDialog`, `AppointmentsDirectory`, `PublicBookingWizard`, `AppointmentBookingModal`, `AppointmentsWidget`, and `PatientAppointmentsList` never display, copy, open, or send the personalized assessment link, even though `CustomerWelcomeHub` promises *"إرسال رابط التقييم الإكلينيكي المخصص لك"* after booking.
5. **Webhook Authentication & Idempotency Lock Defects**: `POST /api/webhooks/assessments` skips authentication completely if `FILLOUT_WEBHOOK_SECRET` is unset (fail-open), compares raw string equality rather than Fillout HMAC-SHA256 digests + header contracts, and acquires its 24h Redis lock (`assessment-webhook:${submissionId}`) *before* persistence without releasing it on `500` errors — permanently dropping webhook retries on transient failures.
6. **Silent Cross-Check Failure on Invalid Appointments**: In `resolvePatientIdentity()`, if fetching `Patient Appointment/{appointmentId}` throws (non-existent or unreachable appointment ID), the catch block only warns and still classifies Tier 1 as `RESOLVED_EXACT_CODE`.
7. **Incomplete Form Field & URL Parameter Config (`evu5SnvQzaus`)**: `evu5SnvQzausConfig.urlParams` omits `appointmentKey`, clinical flag widgets (`chronic_check`, `meds_check`, `allergies_check`, `pregnancy_lactation_check`) and Sections 2–6 use placeholder widget IDs (`fam_chronic_widget`, etc.) with no audit/sync verification utility against live Fillout form fields.
8. **ERPNext `Patient Assessment` Schema Split-Brain & Conflict Rejection Risk**: `ERPNextAssessmentGateway.createAssessment()` posts unprovisioned custom fields (`assessment_date`, `status`, `personal_history_json`, etc.) while dropping `conflictReason`, `warnings`, and clinical flags (`hasChronicDiseases..isPregnantOrLactating`). Meanwhile `ERPNEXT_VERIFIED_FIELDS.patientAssessment` explicitly forbids querying those fields on list endpoints to prevent ERPNext HTTP 417 (`UNPROVISIONED_ERPNEXT_QUERY_FIELDS`), leaving `AssessmentsQueueView` with `status = 'Submitted'` defaults, `-` vitals, and empty `?status=Conflict` filters — and standard ERPNext `Patient Assessment` rejects `patient: null` on Conflict submissions.
9. **Orphaned Audit & Conflict Resolution UI**: `AssessmentAuditView`, `AssessmentPreviewDrawer`, `ConflictResolutionDialog`, and `getAssessmentAuditListAction()` are completely orphaned from App Router pages; live `/admin/online-care/assessments/[id]` is read-only (no Approve or Resolve Conflict action); `resolveAssessmentConflictAction()` drops `staffNotes` and does not backfill `Vital Signs` to ERPNext upon linking a patient.
10. **Patient Portal & Chart Gaps**: Portal `UnifiedPortalApp` renders hardcoded demo weight/BMI rows (`155` / `47.84`) when `vitalSigns` is empty and hides pending assessment tasks; `/admin/patients/[id]/*` lacks an assessments view; legacy dead `src/lib/erpnext/assessments.ts` remains unused; `PublicHomeAuthBox` magic-link form uses a fake `setTimeout` stub.

---

## 2. User Scenarios & Testing

### User Story 1 — Hydrated Assessment Link Dispatch & UI Sharing Immediately After Booking (Priority: P1)

As a receptionist, logged-in patient, or public customer completing an appointment booking, I expect the system to immediately generate the personalized hydrated Fillout URL (`?code=...&appointment=...&phone=...&name=...`), surface it on the booking confirmation screen and appointment lists, and send it automatically via the configured omnichannel providers (WhatsApp & real Email).

**Independent Test**: Create an appointment through any of the 3 entry points (`receptionBookAppointmentAction`, `bookAppointmentAction`, `publicBookAppointmentAction`) and verify the confirmation returns a valid `assessmentUrl`, records dispatch state cleanly, sends real notification/communication requests (or fails loudly if no provider/recipient exists), and renders Copy / Open / WhatsApp Send controls in the confirmation UI.

**Acceptance Scenarios**:
1. **Given** an appointment booked with a valid patient ID, name, and Egyptian mobile, **When** `bookAppointment()` succeeds, **Then** the return value includes `assessmentUrl`, `dispatchStatus`, and triggers omnichannel invitation dispatch without blocking booking confirmation if delivery fails asynchronously.
2. **Given** the patient's email is synthetic (`*@portal.nutri-shift.com`), **When** outbound dispatch runs, **Then** email is skipped intentionally with explicit telemetry while WhatsApp dispatch executes against the patient's mobile phone via `CommunicationService`.
3. **Given** a receptionist on `BookingSuccessView`, `AppointmentsDirectory`, or `PatientAppointmentsList`, **When** viewing an upcoming/open appointment without a completed assessment, **Then** they can copy the hydrated link, open it, or trigger a one-click server-backed WhatsApp send (or `wa.me` fallback when specified) and see live assessment status (`Pending`, `Sent`, `Submitted`, `Conflict`, `Approved`).
4. **Given** a patient on `PublicBookingWizard` completion, `AppointmentBookingModal` completion, or `AppointmentsWidget`, **When** viewing their booked appointment, **Then** a prominent CTA lets them open their pre-filled Fillout survey immediately.

---

### User Story 2 — Fail-Closed Webhook Ingestion, Retry-Safe Idempotency & Persistent Conflict-Safe Storage (Priority: P1)

As the backend integration platform, I must verify incoming Fillout webhooks fail-closed, preserve retryability when downstream ERPNext/DB errors occur, extract all mapped vitals and clinical sections accurately, and persist every submission (including `Conflict` submissions where `patient` is unresolved) idempotently without schema crashes.

**Independent Test**: POST valid, tampered, duplicate, and transiently failing Fillout payloads to `/api/webhooks/assessments` and verify signature/secret checks, Redis lock release on failure, Portal MariaDB persistence + ERPNext `Vital Signs` / `Patient Assessment` sync status tracking, and accurate conflict classification.

**Acceptance Scenarios**:
1. **Given** `FILLOUT_WEBHOOK_SECRET` is unset in non-test runtime, **When** a webhook hits `/api/webhooks/assessments`, **Then** it fails closed (`500` configuration error or `401`), never allowing unauthenticated ingestion.
2. **Given** a valid HMAC-SHA256 signature (`x-fillout-signature` computed over raw request body) or authorized shared secret header, **When** an unexpected `500` error occurs inside `ingestAssessmentAction()`, **Then** the Redis lock `assessment-webhook:${submissionId}` is released so subsequent Fillout retries process normally instead of returning `200 Duplicate`.
3. **Given** an incoming assessment where `code` is missing/invalid or `appointmentId` does not match `Patient Appointment`, **When** persisted in Portal MariaDB (`patient_assessments`), **Then** the full 4-layer submission, `conflictReason`, `warnings`, `clinicalFlags`, and `sections` are saved with `status = 'Conflict'` without failing on ERPNext mandatory `patient` constraints.
4. **Given** an incoming assessment with valid `patientId` + weight + height, **When** ingested, **Then** ERPNext `Vital Signs` and standard `Patient Assessment` are synced idempotently with per-target state recorded in `sync_status_json` (`mariadb`, `erpnext_assessment`, `erpnext_vitals`).

---

### User Story 3 — Unified Admin Review Queue, Conflict Resolution Workflow & Patient Chart Visibility (Priority: P1)

As a clinic dietitian or admin, I expect `/admin/online-care/assessments` and `/admin/clinic-care/assessments` to display accurate real-time statuses (`Submitted`, `In_Review`, `Conflict`, `Approved`), vitals, and clinical alerts, and allow me to resolve conflicts (`ConflictResolutionDialog`) with `Vital Signs` backfill and approve assessments (`Approved`) directly from active App Router screens without orphaned duplicate views.

**Independent Test**: Load `/admin/online-care/assessments?status=Conflict`, trigger resolution (`link_existing_patient` or `create_family_member`), verify `Vital Signs` + `Patient Assessment` sync cleanly, open `/admin/online-care/assessments/[id]`, approve the assessment, and view patient-scoped assessments on `/admin/patients/[id]/assessments`.

**Acceptance Scenarios**:
1. **Given** assessments in `patient_assessments` (including `'Conflict'` records with `patient_id = null`), **When** staff filters `/admin/online-care/assessments?status=Conflict`, **Then** accurate conflict counts, conflict reasons, phone numbers, and vitals appear cleanly with zero ERPNext HTTP 417 errors.
2. **Given** a `'Conflict'` assessment, **When** staff completes `ConflictResolutionDialog` (from either the queue row or `[id]` detail view), **Then** `resolveAssessmentConflictAction()` binds `patient_id`, persists `staffNotes`, promotes status to `'Submitted'`, backfills ERPNext `Vital Signs` (if weight/height exist and haven't been synced yet) + `Patient Assessment`, and logs audit attribution.
3. **Given** a `'Submitted'` or `'In_Review'` assessment on `/admin/online-care/assessments/[id]`, **When** staff clicks Approve (or Mark In Review), **Then** status updates with `reviewedBy`, `reviewedAt`, and `staffNotes`, and audit logs record the authenticated staff user.
4. **Given** a patient profile (`/admin/patients/[id]`), **When** navigating `PatientProfileNav`, **Then** an **Assessments** nested route (`/admin/patients/[id]/assessments`) streams only that patient's assessments and dispatch history, while legacy orphaned `AssessmentAuditView` & `src/lib/erpnext/assessments.ts` are removed cleanly.

---

### User Story 4 — Portal Truthfulness, Onboarding Alignment & Fillout Schema Verification Tooling (Priority: P2)

As an operations engineer and patient portal user, I expect patient vital tables to show an honest empty state (never hardcoded sample weight `155` / BMI `47.84`), Magic Link UI stubs not to impersonate working emails, and a CLI/verification check for mapping Fillout `evu5SnvQzaus` widget IDs cleanly.

**Acceptance Scenarios**:
1. **Given** a patient with zero `Vital Signs` records on `/`, **When** viewing `UnifiedPortalApp`, **Then** an explicit empty-state prompt (plus assessment CTA if an appointment is pending) renders instead of hardcoded placeholder vitals (`155 kg`, `BMI 47.84`).
2. **Given** `evu5SnvQzausConfig` in `src/config/forms/evu5SnvQzaus.config.ts`, **When** mapped against live Fillout form schema or payload samples, **Then** a validation script verifies whether widget IDs match live Fillout questions and flags unmapped IDs loudly.

---

## 3. Functional Requirements

- **FR-001**: Centralize assessment link templates, default channels, status badges, and queue labels in `src/config/assessments.ts` and `src/copy/assessments.ar.ts`.
- **FR-002**: `bookAppointment()` MUST build `assessmentUrl` via `AssessmentDispatcherService.generatePersonalizedAssessmentUrl()`, persist a tracking record in `appointment_assessment_dispatches`, return `assessmentUrl` on confirmation, and dispatch asynchronously without failing booking creation if an external channel errors (surfacing dispatch failure status cleanly).
- **FR-003**: Replace the `console.log` stub in `AssessmentDispatcherService.dispatchAssessmentInvitation()` with real omnichannel delivery via `ICommunicationService` (`whatsapp` for non-empty phone, `email` only for non-synthetic emails) plus an `assessment_invitation` template in `src/modules/notifications/templates.ts`.
- **FR-004**: Fix `TEMPLATES.appointment_reminder` (`{{bookingSequenceNumber}}` / optional queue token consistency) across `bookAppointment`, `rescheduleAppointment`, and `processEndOfDayNoShows`.
- **FR-005**: Add interactive **"Copy Assessment Link"**, **"Open Survey"**, and **"Send via WhatsApp"** actions to `BookingSuccessView`, `AppointmentsDirectory`, `PatientAppointmentsList`, `PublicBookingWizard`, `AppointmentBookingModal`, and `AppointmentsWidget`.
- **FR-006**: Enforce fail-closed HMAC-SHA256 (or configured header secret) verification on `POST /api/webhooks/assessments` using raw request body text; release `assessment-webhook:${submissionId}` Redis lock inside error paths before returning HTTP `500`.
- **FR-007**: Make `resolvePatientIdentity()` classify unreachable/missing `appointmentId` lookups explicitly (warning + optional strict/conflict flag rather than silent swallow).
- **FR-008**: Introduce MariaDB migration `034-create-patient-assessments-table.sql` (`patient_assessments` + `appointment_assessment_dispatches`) as the durable operational & conflict ledger, implementing idempotent multi-target sync (`sync_status_json`) to ERPNext `Vital Signs` and standard-field-safe `Patient Assessment` (respecting `ERPNEXT_VERIFIED_FIELDS` and Principle IV).
- **FR-009**: Update `resolveAssessmentConflictAction()` and `approveAssessmentAction()` to persist `staffNotes`, `reviewedBy`, `reviewedAt`, transition MariaDB status, backfill ERPNext `Vital Signs` + `Patient Assessment` on conflict resolution, and write audit logs.
- **FR-010**: Consolidate UI into active App Router nested routes (`/admin/online-care/assessments`, `/admin/online-care/assessments/[id]`, `/admin/clinic-care/assessments`, `/admin/patients/[id]/assessments`); delete orphaned `AssessmentAuditView.tsx`, `AssessmentPreviewDrawer.tsx`, and dead `src/lib/erpnext/assessments.ts` (explicitly listed for user approval under Principle §4).
- **FR-011**: Remove fake hardcoded demo vitals in `UnifiedPortalApp.tsx` and unimplemented `setTimeout` stub behavior in `PublicHomeAuthBox.tsx` (replace with real empty states / clear disabled-or-supported messaging).
- **FR-012**: Update `evu5SnvQzausConfig` to declare `appointmentKey: 'appointment'` and provide a schema verification utility (`scripts/verify-fillout-config.ts`) so Fillout widget IDs for Sections 2–6 can be verified against Fillout API / sample payloads without guessing.

---

## 4. Success Criteria

- **SC-001**: Booking an appointment in Reception, Portal, or `/book` returns a valid hydrated Fillout URL and records a dispatch attempt (`sent` / `skipped_no_provider` / `failed` with explicit error) within the same flow.
- **SC-002**: Replaying an identical `submissionId` returns `200 Duplicate`, whereas a `500` ingestion failure releases the Redis lock so the next Fillout retry succeeds cleanly.
- **SC-003**: Unregistered (`patient = null`), cancelled-appointment (`CONFLICT_CANCELLED`), and parameter-tampered (`CONFLICT_TAMPERED`) submissions appear immediately in `/admin/online-care/assessments?status=Conflict` and can be resolved in-UI with `Vital Signs` synced to ERPNext.
- **SC-004**: Full verification gate (`pnpm lint && pnpm type-check && pnpm test && pnpm build`) passes with zero warnings or errors.
