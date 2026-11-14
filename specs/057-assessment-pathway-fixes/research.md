# Phase 0 Research & Architectural Decisions: Assessment Pathway Fixes (`057`)

**Feature Branch**: `057-assessment-pathway-fixes`  
**Spec**: [`spec.md`](./spec.md)  
**Predecessor Reference**: [`specs/049-patient-assessment-system`](../049-patient-assessment-system/spec.md), [`specs/054-*` MariaDB + Multi-Target Sync Pattern (`033-create-service-reports-tables.sql`)](../../src/server/db/migrations/033-create-service-reports-tables.sql)

---

## Decision 1: Durable Operational & Conflict Storage Strategy (MariaDB Ledger + Idempotent ERPNext Sync)

### Context & Conflict Discovered
Existing assessment persistence splits awkwardly across two incompatible expectations:
1. `ERPNextAssessmentGateway` attempts to POST custom fields (`assessment_date`, `status`, `personal_history_json`, etc.) to Frappe Healthcare `Patient Assessment`.
2. `ERPNEXT_VERIFIED_FIELDS.patientAssessment` in [`erpnext-care.schema.ts`](../../src/modules/care/infrastructure/erpnext-care.schema.ts) explicitly forbids querying those unprovisioned custom fields (because Frappe returns **HTTP 417** on list queries with unknown columns), and existing regression tests ([`care-fail-loud.test.ts`](../../src/actions/__tests__/care-fail-loud.test.ts), [`clinic-care.test.tsx`](../../src/app/admin/clinic-care/__tests__/clinic-care.test.tsx)) enforce that `"status"` and `UNPROVISIONED_ERPNEXT_QUERY_FIELDS` are never queried on ERPNext `Patient Assessment`.
3. Furthermore, standard Frappe Healthcare `Patient Assessment` requires a mandatory link to `Patient` — meaning any `CONFLICT_UNREGISTERED` or `CONFLICT_AMBIGUOUS_PHONE` submission (`patientId = null`) either fails on ERPNext write or relies on fragile fallback behavior. Meanwhile `AssessmentsQueueView` ends up showing default `'Submitted'` statuses and `'-'` vitals, and `?status=Conflict` filters return empty results.

### Decision
Adopt **Portal MariaDB (`034-create-patient-assessments-table.sql`) as the authoritative operational, dispatch-tracking, and conflict ledger** while keeping ERPNext synced idempotently via a dedicated multi-target sync tracker (`sync_status_json`), following the established Feature `054` (`service_reports`) architecture:
- **`patient_assessments` (MariaDB)**: Stores the full normalized 4-layer submission (`sections_json`), extracted vitals + clinical flags (`vitals_json`, `clinical_flags_json`), conflict metadata (`conflict_reason`, `warnings_json`, `identity_tier`), dispatch linkage (`appointment_id`, `dispatch_id`), workflow state (`status` in `Submitted | In_Review | Approved | Archived | Conflict`), optimistic lock `version`, staff review attribution (`reviewed_by`, `reviewed_at`, `staff_notes`), and per-target ERPNext sync state (`sync_status_json` tracking `mariadb`, `erpnext_assessment`, and `erpnext_vitals`).
- **`appointment_assessment_dispatches` (MariaDB)**: Tracks every appointment's generated `assessment_url`, primary delivery channel (`whatsapp` / `email`), delivery state (`pending` / `sent` / `skipped_no_provider` / `failed`), provider message ID, retry count, last error message, and linkage to any submitted assessment.
- **ERPNext Sync Projection (Idempotent, Non-Blocking for Conflicts)**:
  - **Resolved patient (`patientId !== null`)**: Syncs (1) ERPNext `Vital Signs` (when `weightKg` or `heightCm` is present and not already synced) and (2) ERPNext `Patient Assessment` using verified core Frappe fields (`patient`, `assessment_datetime`, `assessment_template`, `assessment_description`), leaving `ERPNEXT_VERIFIED_FIELDS.patientAssessment` strictly intact so existing tests continue to pass cleanly.
  - **Conflict (`patientId === null`)**: Persisted durably in MariaDB with `status = 'Conflict'` and `sync_status_json.erpnext_assessment = 'skipped_conflict'`; sync to ERPNext `Vital Signs` and `Patient Assessment` executes automatically inside `resolveAssessmentConflictAction()` when staff binds a `patientId`.
- **Seeder Alignment**: Append `'034-create-patient-assessments-table.sql'` to `MIGRATION_FILES` in [`seed-platform-defaults.ts`](../../src/server/db/seed-platform-defaults.ts) so fresh environments initialize automatically.

### Alternatives Rejected
- **Alternative A: Mutate core ERPNext `Patient Assessment` schema at runtime / query custom fields directly** — Violates Constitution Principle IV (*Never alter ERPNext standard schemas directly without approved seeder provisioning*) and breaks HTTP 417 safety invariants tested by `clinic-care.test.tsx`.
- **Alternative B: Store everything in Redis** — Volatile, non-queryable for queue filtering (`?status=Conflict`), patient history tabs, or audit compliance.

---

## Decision 2: Outbound Appointment → Assessment Dispatch Wiring & Delivery Architecture

### Context & Conflict Discovered
1. `bookAppointment()` queues an email `appointment_reminder` inside Redis/BullMQ and never calls `onAppointmentScheduledListener()`, never generates `assessmentUrl`, and never returns a link to callers.
2. `onAppointmentScheduledListener()` only existed as an unwired listener invoking `AssessmentDispatcherService.dispatchAssessmentInvitation()`, which itself was a `console.log()` stub returning hardcoded `queuedCount`.
3. `031-create-workflow-tables.sql` (the workflow engine) is not even listed in `MIGRATION_FILES` inside `seed-platform-defaults.ts`, so relying purely on an unseeded database workflow trigger would fail silently in production/local environments.

### Decision
Implement **Direct Post-Commit Async Dispatch + Tracking + UI Link Propagation**:
1. Inside `bookAppointment()` (`src/modules/appointments/application/book-appointment.action.ts`), after ERPNext creates `Patient Appointment`:
   - Synchronously compute the deterministic personalized URL via `AssessmentDispatcherService.generatePersonalizedAssessmentUrl()` (no network I/O needed) so **`assessmentUrl` is always present in the confirmation response** across `receptionBookAppointmentAction`, `bookAppointmentAction`, and `publicBookAppointmentAction`.
   - Record an initial row in `appointment_assessment_dispatches` (`dispatchStatus = 'pending'`).
   - Trigger `onAppointmentScheduledListener()` asynchronously (`void ...catch(...)` with fail-loud persistence updating `dispatch_status = 'failed'` + `last_error` in MariaDB, never crashing the already-committed appointment creation) AND make manual **Send / Resend via WhatsApp** available in UI backed by a server action (`dispatchAssessmentLinkAction`).
2. Inside `AssessmentDispatcherService.dispatchAssessmentInvitation()`:
   - Inject/resolve `ICommunicationService` (`CommunicationService`) and notification dispatch cleanly:
     - **WhatsApp Channel**: Dispatch whenever normalized patient mobile exists (`patientPhone`), using provider resolution (`tenantId`, `branchId`) via `CommunicationService.sendMessage()` with `sourceModule: 'assessments'` and idempotency key `assess-invite:${appointmentId}:whatsapp:${attemptKey}`.
     - **Email Channel**: Dispatch only if `patientEmail` is present AND **not** a synthetic placeholder (`!*@portal.nutri-shift.com`). When synthetic, record `email: 'skipped_synthetic_email'` cleanly in dispatch telemetry instead of sending bounced SMTP/Resend jobs.
     - **Explicit Failure Semantics**: If neither channel has a reachable destination or no provider is configured, return `{ status: 'skipped_no_provider' | 'failed', error }` and record it in `appointment_assessment_dispatches` — never fake `{ sent: true }`.
3. **Appointment Reminder Template Parity**:
   - Register `'assessment_invitation'` in `src/modules/notifications/types.ts` and `src/modules/notifications/templates.ts`.
   - Fix `TEMPLATES.appointment_reminder` in `templates.ts` (`{{bookingSequenceNumber}}` instead of mismatched `{{queueToken}}`) and include optional `assessmentUrl` CTA block so appointment confirmations across `bookAppointment`, `rescheduleAppointment`, and `processEndOfDayNoShows` render consistent sequence numbers and links.

### Alternatives Rejected
- **Alternative A: Route dispatch exclusively through `domainEventBus` -> workflow engine (`031`)** — `031-create-workflow-tables.sql` is unseeded in `MIGRATION_FILES` and workflow tables may be empty; direct listener invocation after appointment creation guarantees reliability while optionally emitting an additive `domainEventBus` event later without coupling dispatch correctness to workflow rules.
- **Alternative B: Block appointment creation if WhatsApp provider fails** — Would break reception & public booking whenever external WhatsApp gateway has transient downtime; recording `dispatchStatus = 'failed'` with UI one-click retry & link Copy honors both resilience and Fail Loud transparency.

---

## Decision 3: Fail-Closed Fillout Webhook Security & Retry-Safe Idempotency

### Context & Conflict Discovered
`POST /api/webhooks/assessments` in [`src/app/api/webhooks/assessments/route.ts`](../../src/app/api/webhooks/assessments/route.ts) has three critical flaws:
1. If `process.env.FILLOUT_WEBHOOK_SECRET` is unset, it skips signature/secret checks completely (fail-open).
2. It parses `await req.json()` directly and compares `signature !== secret` as raw plain text instead of verifying an HMAC-SHA256 signature computed over the raw request body (and/or configured Fillout shared secret header with timing-safe equality).
3. It sets Redis NX key `assessment-webhook:${submissionId}` with a 24h TTL **before** calling `ingestAssessmentAction()`, and does **not** delete that key when ingestion fails with HTTP `500` — causing subsequent Fillout retries to receive `200 Duplicate` and be lost permanently.

### Decision
Refactor `/api/webhooks/assessments` using standard cryptographic verification and two-phase lock management:
1. **Raw Body First**: Read `const rawBody = await req.text()` once before `JSON.parse(rawBody)`. Return `400 Bad Request` cleanly if JSON parsing fails.
2. **Fail-Closed Verification**: Extract verification into a pure helper/adapter method (`verifyFilloutWebhookRequest(headers, rawBody, env)`):
   - In non-test runtimes (`process.env.NODE_ENV !== 'test'`), missing `FILLOUT_WEBHOOK_SECRET` returns `500` (configuration error) and logs loudly — never bypasses auth.
   - Support documented Fillout authentication modes using `crypto.timingSafeEqual`:
     - HMAC-SHA256 digest verification (`x-fillout-signature` / configured header against `createHmac('sha256', secret).update(rawBody).digest('hex')` and `sha256=<hex>` variant).
     - Exact constant-time bearer/header secret match (`x-fillout-secret` / `authorization`) only when explicitly configured via `ASSESSMENT_CONFIG.webhook.authMode` (default `'hmac_or_header'` or strict `'hmac'` per environment configuration).
3. **Retry-Safe Lock + Durable DB Dedup**:
   - Acquire Redis short-lived processing lock `assessment-webhook:${submissionId}` (`SET ... NX EX`).
   - Before executing ingestion, also check MariaDB `patient_assessments` by `external_submission_id` so duplicates past the 24h Redis TTL still return `200 { status: 'duplicate' }` idempotently.
   - Wrap `ingestAssessmentAction()` in `try / catch`: on any thrown error or `{ success: false }` fatal persistence error, **explicitly release (`del`) `assessment-webhook:${submissionId}`** inside the failure path before returning HTTP `500` so Fillout retries succeed cleanly.

---

## Decision 4: Identity Resolution Appointment Cross-Check Explicitness

### Context & Conflict Discovered
In [`resolvePatientIdentity()`](../../src/modules/patients/application/resolve-patient-identity.ts), fetching `Patient Appointment/${appointmentId}` wraps the HTTP call in a `try/catch` that logs `console.warn` and still completes Tier 1 as `RESOLVED_EXACT_CODE` when `code` matched. Invalid, deleted, or unreachable appointment IDs can silently bypass appointment cross-checks.

### Decision
Make appointment cross-check outcomes explicit:
- Distinguish **404 / Not Found** (`warnings.push('APPOINTMENT_NOT_FOUND')`) from **Transient / Network Error** (`warnings.push('APPOINTMENT_VERIFICATION_UNAVAILABLE')`) rather than silently swallowing both identically.
- When `appointmentId` was supplied in webhook URL params (`?appointment=...`) and ERPNext returns 404 or mismatched patient on that appointment:
  - Flag a structured warning in `warnings_json`.
  - Apply explicit policy (`ASSESSMENT_CONFIG.identity.onInvalidAppointment = 'downgrade_to_conflict'` or `'warn_and_bind'` — defaulting to `'conflict'` when appointment ID exists on payload and points to a different patient, and explicit `'APPOINTMENT_NOT_FOUND'` warning + `IDENTITY_CONFLICT_STATUS` audit flag when `appointmentId` does not exist at all, while propagating 5xx ERPNext outages cleanly if strict verification is enabled so transient outages trigger webhook retry rather than misclassifying real patients!).

---

## Decision 5: Fillout `evu5SnvQzaus` Field Config Alignment & Verification Tooling

### Context & Conflict Discovered
[`evu5SnvQzaus.config.ts`](../../src/config/forms/evu5SnvQzaus.config.ts) accurately maps Section 1 (`personal`) and core `vitals` IDs (`weight`, `height`, `age`, `gender`), **except**:
- `urlParams` lacks `appointmentKey: 'appointment'` (even though `AssessmentDispatcherService` appends `&appointment=...`).
- Clinical safety checkbox widget IDs (`chronic_check`, `meds_check`, `allergies_check`, `pregnancy_lactation_check`) and Sections 2–6 use placeholder strings (`fam_chronic_widget`, `hist_meds_check`, etc.) that have not been verified against the live Fillout form JSON schema.

### Decision
1. Extend `evu5SnvQzausConfig.urlParams` to include `appointmentKey: 'appointment'` (sourced centrally from `ASSESSMENT_CONFIG.filloutUrlParams`).
2. Update `FilloutAdapter` / `VitalsExtractor` schema contracts to preserve both extracted typed fields and **raw unmapped questions fallback** in `sections_json` so zero patient answers are ever discarded even before all Section 2–6 widget IDs are verified.
3. Add a lightweight CLI verification utility (`scripts/verify-fillout-config.ts`) that takes either a live `FILLOUT_API_KEY` fetch (`GET https://api.fillout.com/v1/api/forms/evu5SnvQzaus`) OR a saved sample webhook JSON payload and outputs an exact **mapped vs unmapped vs placeholder widget ID report** — never guessing live IDs blindly.

---

## Decision 6: UI Consolidation, Actionability, Patient Profile Nested Route & Dead-Code Cleanup

### Context & Conflict Discovered
- Duplicate orphaned components (`AssessmentAuditView.tsx`, `AssessmentPreviewDrawer.tsx`, and unused `src/lib/erpnext/assessments.ts` + `getAssessmentAuditListAction()`) coexist alongside active nested routes (`/admin/online-care/assessments`, `/admin/online-care/assessments/[id]`, `/admin/clinic-care/assessments`).
- Meanwhile `/admin/online-care/assessments/[id]` has no **Approve**, **Mark In Review**, or **Resolve Conflict** action buttons, `ConflictResolutionDialog` is completely orphaned (never rendered in any route), and `/admin/patients/[id]/*` lacks an **Assessments** sub-route (`PatientProfileNav` stops at `audit`).
- Patient-facing `UnifiedPortalApp` renders fake hardcoded weight/BMI rows (`155` / `47.84`) when `vitalSigns` is empty, and `PublicHomeAuthBox` displays a fake `setTimeout` Magic Link stub.

### Decision
Enforce `AGENTS.md` Nested Route Architecture & Remove Dead Code (`architectural-errors-log.md #001, #002`):
1. **Queue & Detail Consolidation**:
   - Upgrade [`AssessmentsQueueView.tsx`](../../src/components/admin/care/AssessmentsQueueView.tsx) and `/admin/online-care/assessments/[id]` to read from the new MariaDB `patient_assessments` repository (enriched with ERPNext patient names/practitioner metadata) so real statuses (`Submitted`, `In_Review`, `Conflict`, `Approved`, `Archived`), parsed vitals (`weightKg`, `bmi`), and clinical alerts render accurately.
   - Mount `ConflictResolutionDialog` directly inside both the `'Conflict'` queue rows and the `[id]` detail view; add **Mark In Review**, **Approve Assessment**, and **Staff Notes** actions on `[id]` wired to `approveAssessmentAction()` / MariaDB status transitions + audit logs.
   - Update `resolveAssessmentConflictAction()` so resolving a conflict saves `staffNotes`, promotes status, and backfills ERPNext `Vital Signs` + `Patient Assessment`.
2. **Patient Profile Nested Route**:
   - Add `/admin/patients/[id]/assessments/page.tsx` and register the link in `DIAGNOSTICS_CONFIG.routes` (or `ASSESSMENT_CONFIG.routes`) + [`PatientProfileNav.tsx`](../../src/components/admin/patients/PatientProfileNav.tsx).
3. **Booking & Appointment Actionability**:
   - Build a clean reusable `<AssessmentLinkActions />` UI widget (`Copy Link`, `Open Survey`, `Send WhatsApp` calling a server action with live dispatch status badge) for `BookingSuccessView`, `QuickAppointmentDialog`, `AppointmentsDirectory`, `PatientAppointmentsList`, `PublicBookingWizard`, `AppointmentBookingModal`, and `AppointmentsWidget`.
4. **Honest Patient Portal + Cleanup Requiring User Approval (Principle §4)**:
   - Replace hardcoded demo rows (`155` / `47.84`) in `UnifiedPortalApp.tsx` with an honest empty state + assessment CTA if an appointment has an unsubmitted assessment link.
   - Replace `PublicHomeAuthBox` fake `setTimeout` Magic Link tab with either real WhatsApp/OTP sign-in redirect or explicit removal of the unimplemented stub tab.
   - Explicitly flag removal of orphaned `src/components/admin/online-care/AssessmentAuditView.tsx`, `src/components/admin/online-care/AssessmentPreviewDrawer.tsx`, dead `src/lib/erpnext/assessments.ts`, and `getAssessmentAuditListAction()` (keeping tests updated cleanly after written approval per `AGENTS.md` §4).
