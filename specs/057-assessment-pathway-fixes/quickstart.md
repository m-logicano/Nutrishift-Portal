# Verification & Integration Quickstart: Assessment Pathway Fixes (`057`)

**Feature Branch**: `057-assessment-pathway-fixes`  
**Plan**: [`plan.md`](./plan.md) | **Contracts**: [`assessment-pathway-fix.contract.ts`](./contracts/assessment-pathway-fix.contract.ts)

---

## 1. Prerequisites & Database Provisioning

1. **Apply Migration `034`**: Ensure `034-create-patient-assessments-table.sql` is registered in `MIGRATION_FILES` inside [`seed-platform-defaults.ts`](../../src/server/db/seed-platform-defaults.ts) and initialize/seed platform defaults in your MariaDB instance.
2. **Environment Configuration**:
   - Configure `FILLOUT_WEBHOOK_SECRET` (non-empty 32+ char secret) before hitting `/api/webhooks/assessments` in non-test environments.
   - Optionally set `FILLOUT_API_KEY` if validating live form questions via `scripts/verify-fillout-config.ts`.
   - Ensure at least one WhatsApp or Email provider account is provisioned in `communication_providers` (or verify explicit `skipped_no_provider` status handling).

---

## 2. Automated Verification Scenarios (TDD Targets)

### Scenario A — Booking Creates Hydrated Link, Dispatch Ledger Row & Template Alignment
1. Book an appointment through each entry point:
   - `receptionBookAppointmentAction()` (`src/actions/admin.ts`)
   - `bookAppointmentAction()` (`src/actions/appointments.ts`)
   - `publicBookAppointmentAction()` (`src/actions/public-booking.ts`)
2. Verify return payloads conform to [`BookingAssessmentLinkSummarySchema`](./contracts/assessment-pathway-fix.contract.ts) (`assessmentUrl` includes `?code=...&appointment=...&phone=...&name=...`).
3. Verify `appointment_assessment_dispatches` contains one row keyed by `appointment_id`:
   - Synthetic `*@portal.nutri-shift.com` email records `email: 'skipped_synthetic_email'` while attempting WhatsApp.
   - `TEMPLATES.appointment_reminder` renders `bookingSequenceNumber` (no blank `{{queueToken}}` token), and `assessment_invitation` sends the personalized survey URL.
4. Run unit/integration checks:
   - `pnpm test src/modules/assessments/application/__tests__/dispatch-assessment-link.service.test.ts`
   - Booking & template unit tests added for Phase 1.

### Scenario B — Webhook Fail-Closed Auth, Retry Lock Release & Durable Ingestion
1. Send `POST /api/webhooks/assessments`:
   - **Missing `FILLOUT_WEBHOOK_SECRET`** in non-test runtime → returns HTTP `500` (fails closed).
   - **Invalid HMAC-SHA256 signature** in `x-fillout-signature` → returns HTTP `401`.
   - **Simulated downstream failure (`500`)** inside `ingestAssessmentAction()` → returns HTTP `500` **and releases** `assessment-webhook:${submissionId}` from Redis; re-sending the identical signed webhook then processes normally instead of returning `200 Duplicate`.
   - **Replaying an already persisted `submissionId`** → returns HTTP `200 { status: 'duplicate' }`.
2. Verify Conflict persistence:
   - Unknown/unregistered patient or broken `?appointment=...` reference writes a durable row in `patient_assessments` with `status = 'Conflict'`, `patient_id = NULL`, explicit `conflict_reason` + `warnings_json`, and `sync_status_json.erpnext_assessment = 'skipped_conflict'` (zero ERPNext crash).

### Scenario C — Unified Queue Filtering, Conflict Resolution Backfill & Patient Assessments Tab
1. Open `/admin/online-care/assessments?status=Conflict` and `/admin/clinic-care/assessments`:
   - Confirm conflict submissions render accurately with clinical alerts and vitals (no hardcoded `'-'` fallback when vitals exist, zero ERPNext HTTP 417 errors).
   - Confirm existing regression guards remain green:
     - `pnpm test src/actions/__tests__/care-fail-loud.test.ts`
     - `pnpm test src/app/admin/clinic-care/__tests__/clinic-care.test.tsx`
2. Trigger conflict resolution (`ConflictResolutionDialog` → `resolveAssessmentConflictAction()`):
   - Link existing patient / create family member with non-empty `staffNotes`.
   - Verify `patient_assessments.status` transitions to `Submitted`, `staff_notes` & `reviewed_by` persist, optimistic lock `version` increments, and `sync_status_json` records `synced` for both `erpnext_vitals` (`Vital Signs`) and `erpnext_assessment` (`Patient Assessment`).
3. Open `/admin/online-care/assessments/[id]` → **Mark In Review** / **Approve** → confirm `status = 'Approved'`, `reviewed_at` stored in Cairo `YYYY-MM-DD HH:mm:ss` format, and audit log written.
4. Open `/admin/patients/[id]/assessments` via [`PatientProfileNav`](../../src/components/admin/patients/PatientProfileNav.tsx) → confirm patient-scoped assessments and dispatch tracking load cleanly.

### Scenario D — Patient Portal Truthfulness & Fillout Widget Audit
1. Load patient portal `/` for a test patient with zero `Vital Signs`:
   - Confirm `UnifiedPortalApp` renders an honest empty state (zero hardcoded `155` kg / `47.84` BMI values) and surfaces any pending appointment assessment CTA.
2. Run the Fillout config audit check (`npx tsx scripts/verify-fillout-config.ts --sample ...` or `--live` with `FILLOUT_API_KEY`):
   - Review `VerifyFilloutConfigResult` report identifying placeholder Section 2–6 widget IDs vs live Fillout questions.

---

## 3. Mandatory Verification Gate

Before marking implementation complete:

```bash
pnpm lint && pnpm type-check && pnpm test && pnpm build
```

All four checks must pass cleanly without suppressed errors or skipped regression tests.
