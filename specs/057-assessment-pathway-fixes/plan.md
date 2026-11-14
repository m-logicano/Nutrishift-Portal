# Implementation Plan: End-to-End Appointment-to-Assessment Dispatch, Webhook Reliability, Persistent Ledger & Unified Review UI

**Branch**: `057-assessment-pathway-fixes` | **Date**: 2026-11-11 | **Spec**: [`specs/057-assessment-pathway-fixes/spec.md`](./spec.md)  
**Input**: Feature specification from `specs/057-assessment-pathway-fixes/spec.md` and Phase 0 architectural resolutions in [`research.md`](./research.md).

---

## Summary

Feature `049-patient-assessment-system` implemented isolated building blocks (URL generator, Fillout webhook route, identity resolver, conflict dialog), but ten integration, persistence, security, and UI gaps prevent the end-to-end appointment → hydrated Fillout link → webhook response → clinical review workflow from functioning reliably.

This remediation plan delivers four cohesive pillars without breaking ERPNext Healthcare constraints (`ERPNEXT_VERIFIED_FIELDS`, Constitution Principle IV):
1. **End-to-End Outbound Link Dispatch & UI Sharing**: Wire `bookAppointment()` to generate `assessmentUrl` deterministically, record tracking state in Portal MariaDB (`appointment_assessment_dispatches`), invoke `onAppointmentScheduledListener()` -> `AssessmentDispatcherService` via real `CommunicationService` WhatsApp/Email adapters (skipping synthetic `*@portal.nutri-shift.com` emails explicitly), fix `TEMPLATES.appointment_reminder` (`{{bookingSequenceNumber}}`) + add `assessment_invitation`, and expose Copy / Open / WhatsApp Send UI actions across reception, portal, and public booking views.
2. **Fail-Closed Webhook Security & Retry-Safe Idempotency**: Enforce raw-body HMAC-SHA256 / constant-time secret verification (fail-closed when `FILLOUT_WEBHOOK_SECRET` is missing outside tests) on `POST /api/webhooks/assessments`, release `assessment-webhook:${submissionId}` Redis lock on `500` failures so Fillout retries succeed, and handle missing/mismatched `appointmentId` lookups explicitly in `resolvePatientIdentity()`.
3. **Durable MariaDB Ledger & Idempotent ERPNext Sync**: Introduce migration `034-create-patient-assessments-table.sql` (`patient_assessments` + `appointment_assessment_dispatches`), enabling durable persistence of Conflict records (`patient_id = NULL`), clinical flags, optimistic locking (`version`), full section responses + raw unmapped fallback, and per-target ERPNext sync state (`sync_status_json` for `Vital Signs` + verified-field `Patient Assessment`).
4. **Unified Nested Review UI, Patient Assessments Tab & Truthful Portal**: Connect active App Router routes (`/admin/online-care/assessments`, `/admin/online-care/assessments/[id]`, `/admin/clinic-care/assessments`) and new `/admin/patients/[id]/assessments` (`PatientProfileNav`) to the MariaDB ledger with `ConflictResolutionDialog`, Approve / Mark In Review actions, `Vital Signs` backfill on conflict resolution, Fillout schema verification tooling (`scripts/verify-fillout-config.ts`), honest portal empty states (removing fake hardcoded weight `155` / BMI `47.84` and fake Magic Link timeout stub), and authorized cleanup of orphaned dead code.

---

## Technical Context

**Language/Version**: TypeScript 5.x (`strict: true`), Next.js 15 App Router, React 19  
**Primary Dependencies**: `zod`, `mysql2/promise` (MariaDB pool), `ioredis`, `bullmq`, `@/modules/communications` (`CommunicationService`), ERPNext REST API gateway, Tailwind CSS + Lucide icons  
**Storage**:
- Portal MariaDB (`getMariaDbPool()`, Cairo `YYYY-MM-DD HH:mm:ss` datetimes) for durable `patient_assessments` and `appointment_assessment_dispatches`
- Redis (`acquireIdempotencyLock` + failure unlock) for short-lived webhook deduplication
- ERPNext Healthcare (`Patient Appointment`, verified-field `Patient Assessment`, `Vital Signs`) via idempotent sync projector
**Testing**: Vitest (`pnpm test`), TypeScript compiler (`pnpm type-check`), ESLint (`pnpm lint`), Next.js production build (`pnpm build`)  
**Target Platform**: Node.js Linux/Windows server runtime + Browser client SPA components  
**Project Type**: Full-stack multi-tenant healthcare clinical portal  
**Performance Goals**: Webhook signature verification + durable MariaDB write + lock handoff < 300ms; booking response remains non-blocking even if WhatsApp gateway lags (`dispatchStatus` updated asynchronously + manual retry button)  
**Constraints**:
- Zero unprovisioned fields sent in ERPNext `Patient Assessment` list queries (must preserve green tests in [`care-fail-loud.test.ts`](../../src/actions/__tests__/care-fail-loud.test.ts) and [`clinic-care.test.tsx`](../../src/app/admin/clinic-care/__tests__/clinic-care.test.tsx))
- Functions ≤20 lines where practical, shallow nesting ≤3, strict Zod input/output boundaries, zero `any`
- Read-only constraint on reference workspace `mdiprove-local` (never modified)
**Scale/Scope**: ~30 source files across `src/modules/assessments`, `src/modules/appointments`, `src/modules/notifications`, `src/modules/patients`, `src/actions`, `src/config`, `src/copy`, `src/server/db`, `src/app`, `src/components`, and `scripts/`.

---

## Constitution Check

*GATE: Must pass before Phase 0 research and re-verified after Phase 1 design (`specs/057-assessment-pathway-fixes/data-model.md`, `contracts/`).*

| Principle | Pre-Design Check | Post-Design Status | Enforcement in Feature 057 |
|---|---|---|---|
| **I. Fail Loud** | PASS | PASS | Fail-closed webhook secret/HMAC validation (`500` on missing env secret outside Vitest, `401` on signature mismatch); Redis lock released on errors; explicit `skipped_no_provider` / `failed` dispatch tracking (no fake `console.log` success); explicit `APPOINTMENT_NOT_FOUND` vs transient error handling in identity resolver. |
| **II. No Hardcoded Values** | PASS | PASS | All URL query param keys, webhook headers, retry/lock TTLs, and route paths live in [`src/config/assessments.ts`](../../src/config/assessments.ts), [`src/config/forms/evu5SnvQzaus.config.ts`](../../src/config/forms/evu5SnvQzaus.config.ts), [`src/config/diagnostics.ts`](../../src/config/diagnostics.ts), [`src/config/care.ts`](../../src/config/care.ts), and [`src/copy/assessments.ar.ts`](../../src/copy/assessments.ar.ts) / [`src/copy/assessments.en.ts`](../../src/copy/assessments.en.ts). |
| **III. Plan Before Act** | PASS | PASS | Complete Spec (`spec.md`), Research (`research.md`), Data Model (`data-model.md`), Contracts (`contracts/`), Quickstart (`quickstart.md`), and this `plan.md` authored prior to any `src/` edit. |
| **IV. Non-Destructive External Integration** | PASS | PASS | Zero runtime mutations to ERPNext core schemas; `ERPNEXT_VERIFIED_FIELDS.patientAssessment` remains strictly respected; Portal MariaDB (`034`) handles rich 4-layer JSON & `Conflict` rows while standard ERPNext `Vital Signs` + `Patient Assessment` sync cleanly via idempotent projector. |
| **V. SOLID, Clean Code & Nested Route Separation** | PASS | PASS | Port interfaces (`IAssessmentDispatchRepository`, `IAssessmentLedgerRepository`, `IAssessmentSyncProjector`), reusable UI `<AssessmentLinkActions />`, nested App Router route `/admin/patients/[id]/assessments` (zero `?tab=` monoliths), zero imports from `specs/`, removal of duplicate orphaned views. |
| **VI. Strict Type Safety & Zod Boundaries** | PASS | PASS | Zero `any`; every webhook, dispatch action, ledger read/write, and review transition validates through Zod schemas and optimistic `version` checks. |
| **VII. TDD & Verification Gate** | PASS | PASS | Unit & integration tests targeted for dispatcher, templates, webhook HMAC/lock release, MariaDB repositories, conflict resolution backfill, and queue views before `pnpm lint && pnpm type-check && pnpm test && pnpm build`. |
| **MariaDB Cairo Datetime Rule** | PASS | PASS | All SQL `DATETIME` values in `034` formatted strictly via `formatMariaDbDateTime()` (`YYYY-MM-DD HH:mm:ss` in `Africa/Cairo`). |

---

## Project Structure

### Documentation (`specs/057-assessment-pathway-fixes/`)

```text
specs/057-assessment-pathway-fixes/
├── spec.md                                     # Requirements (FR-001..FR-012) & User Stories (US1..US4)
├── research.md                                 # Phase 0 architectural & trade-off decisions
├── data-model.md                               # Phase 1 MariaDB entities, ledger fields & state machines
├── quickstart.md                               # Phase 1 verification & integration runbook
├── plan.md                                     # This implementation plan
└── contracts/
    └── assessment-pathway-fix.contract.ts      # Typed Zod schemas & repository/projector ports
```

### Source Code Affected (`c:\wamp64\www\Nutrishift-Portal\`)

```text
src/
├── config/
│   ├── assessments.ts                          # Webhook headers/modes, Fillout param keys, dispatch/identity policies
│   ├── diagnostics.ts                          # Register patientAssessments nested route path helper
│   └── forms/evu5SnvQzaus.config.ts            # Add appointmentKey + audit metadata for clinical/Section 2–6 widgets
├── copy/
│   ├── assessments.ar.ts                       # Link copy/send buttons, dispatch status labels, approval & empty states
│   └── assessments.en.ts                       # Matching EN copy parity for shared badges/buttons
├── server/db/
│   ├── migrations/
│   │   └── 034-create-patient-assessments-table.sql   # patient_assessments & appointment_assessment_dispatches DDL
│   └── seed-platform-defaults.ts               # Append 034 migration to MIGRATION_FILES
├── modules/
│   ├── notifications/
│   │   ├── types.ts                            # Add 'assessment_invitation' NotificationType
│   │   └── templates.ts                        # Add assessment_invitation; align appointment_reminder vars ({{bookingSequenceNumber}})
│   ├── patients/application/
│   │   └── resolve-patient-identity.ts         # Explicit 404 vs transient appointment check warnings/conflict handling
│   ├── appointments/application/
│   │   ├── book-appointment.action.ts          # Build assessmentUrl, persist initial dispatch row, trigger listener, align reminder data
│   │   ├── reschedule-appointment.action.ts    # Align reminder template variables cleanly
│   │   ├── process-no-shows.job.ts             # Align reminder/notification payload variables
│   │   └── listeners/
│   │       └── appointment-scheduled.listener.ts # Pass patientEmail, branchId, tenantId & surface dispatch outcomes
│   ├── assessments/
│   │   ├── domain/
│   │   │   ├── assessment.types.ts             # Extend schemas (clinicalFlags, syncStatus, version, rawUnmapped)
│   │   │   └── vitals-extractor.ts             # Preserve rawUnmapped fallback alongside typed extraction
│   │   ├── application/
│   │   │   ├── dispatch-assessment-link.service.ts # Replace console.log stub with CommunicationService + dispatch repo tracking
│   │   │   ├── ingest-assessment.action.ts     # Persist MariaDB ledger row -> idempotent ERPNext Vital Signs + Patient Assessment sync
│   │   │   ├── resolve-conflict.action.ts      # Save staffNotes, bind patientId, backfill Vital Signs + Patient Assessment, audit log
│   │   │   └── ports/                          # IAssessmentDispatchRepository, IAssessmentLedgerRepository, IAssessmentSyncProjector
│   │   └── infrastructure/
│   │       ├── adapters/fillout.adapter.ts     # Raw-body HMAC-SHA256 / fail-closed verification helper + payload normalization
│   │       ├── repositories/
│   │       │   ├── assessment-dispatch.repo.ts # MariaDB CRUD for appointment_assessment_dispatches
│   │       │   └── assessment-ledger.repo.ts   # MariaDB CRUD + optimistic lock transitions for patient_assessments
│   │       └── sync/
│   │           └── erpnext-assessment-sync.projector.ts # Idempotent multi-target ERPNext writer + per-target sync_status_json
│   └── care/infrastructure/
│       └── erpnext-care.gateway.ts             # Back queue/profile assessment reads from MariaDB ledger enriched w/ patient metadata
├── actions/
│   ├── admin.ts                                # receptionBookAppointmentAction returns assessmentUrl + dispatchStatus; manual dispatch action
│   ├── appointments.ts                         # bookAppointmentAction returns assessmentUrl + dispatchStatus
│   ├── public-booking.ts                       # publicBookAppointmentAction returns assessmentUrl + dispatchStatus
│   ├── care.ts                                 # Wire getFilteredAssessmentsAction + new manual dispatch/transition actions cleanly
│   └── online-care.ts                          # Update approveAssessmentAction (MariaDB ledger + ERPNext safe sync) & deprecate/remove audit stub
├── app/
│   ├── api/webhooks/assessments/route.ts       # Fail-closed HMAC/secret auth, rawBody read, lock release on error, DB dedup
│   └── admin/
│       ├── online-care/assessments/
│       │   ├── page.tsx                        # Include conflict & status counts from MariaDB ledger
│       │   └── [id]/page.tsx                   # Load full MariaDB sections/alerts + Approve / In Review / Conflict Resolution controls
│       ├── clinic-care/assessments/page.tsx    # Parity with MariaDB-backed queue & conflict resolution
│       └── patients/[id]/assessments/page.tsx  # New nested App Router patient assessments + dispatch history view
├── components/
│   ├── assessments/
│   │   └── AssessmentLinkActions.tsx           # Reusable Copy / Open / Send WhatsApp widget + dispatch badge
│   ├── admin/
│   │   ├── BookingSuccessView.tsx              # Show hydrated Assessment Link card + Copy/Open/WhatsApp Send
│   │   ├── QuickAppointmentDialog.tsx          # Pass assessmentUrl & dispatch state into confirmation view
│   │   ├── QuickBookingForm.tsx                # Propagate assessmentUrl & dispatch state
│   │   ├── AppointmentsDirectory.tsx           # Show assessment dispatch badge & Copy/Open/Send row actions
│   │   ├── care/AssessmentsQueueView.tsx       # Render real vitals, clinical alerts, Conflict filter & inline Resolve trigger
│   │   └── patients/
│   │       ├── PatientAppointmentsList.tsx     # Per-appointment AssessmentLinkActions on patient profile
│   │       └── PatientProfileNav.tsx           # Add nested "Assessments" link alongside overview/documents/vitals/inbody
│   ├── portal/
│   │   ├── AppointmentBookingModal.tsx         # Success screen shows "Start Health Assessment Now" button
│   │   ├── AppointmentsWidget.tsx              # Pending assessment CTA per upcoming appointment
│   │   ├── UnifiedPortalApp.tsx                # Honest empty state (remove hardcoded 155 / 47.84 rows) + pending assessment prompt
│   │   └── PublicHomeAuthBox.tsx               # Replace fake setTimeout Magic Link tab with truthful OTP/supported sign-in state
│   └── public/
│       └── PublicBookingWizard.tsx             # Success screen displays hydrated assessment survey CTA immediately
└── scripts/
    └── verify-fillout-config.ts                # CLI check comparing evu5SnvQzausConfig widget IDs vs Fillout API / sample JSON
```

**Cleanup Candidates (Explicit Approval Required under `AGENTS.md` §4)**:
- `src/lib/erpnext/assessments.ts` (zero runtime callers; unsafe core Doctype writes)
- `src/components/admin/online-care/AssessmentAuditView.tsx` (orphaned duplicate queue component)
- `src/components/admin/online-care/AssessmentPreviewDrawer.tsx` (orphaned duplicate preview drawer)
- `getAssessmentAuditListAction()` inside `src/actions/online-care.ts` (superseded by unified `getFilteredAssessmentsAction`; note `src/actions/__tests__/care-fail-loud.test.ts` currently covers it and will be updated cleanly once removal is approved)

---

## Structure Decision

**Decision**: Keep domain, application services, ports, MariaDB repositories, and ERPNext sync projector encapsulated inside `src/modules/assessments/` (mirroring Feature `054` `src/modules/service-reports/`), expose App Router Server Actions from `src/actions/`, and render UI through nested App Router pages (`/admin/online-care/assessments/[id]`, `/admin/patients/[id]/assessments`) rather than query-string tabs.  
**Why**: Enforces `AGENTS.md` Component vs View separation (`#001`), preserves `ERPNEXT_VERIFIED_FIELDS` HTTP 417 guarantees, prevents duplicate "Dependency Shield" adapters (`#002`), and guarantees offline/conflict resilience when `patient_id` is unresolved.

---

## Phased Implementation Strategy

### Phase 1: Durable Schema, Config & Domain Ports (Foundation)
1. Add MariaDB migration `034-create-patient-assessments-table.sql` (`appointment_assessment_dispatches`, `patient_assessments`) using `formatMariaDbDateTime` Cairo strings, and register `'034-create-patient-assessments-table.sql'` in `seed-platform-defaults.ts`.
2. Centralize webhook headers/modes, Fillout param keys (`appointmentKey: 'appointment'`), identity cross-check policies, and patient assessment route paths in `src/config/assessments.ts`, `src/config/forms/evu5SnvQzaus.config.ts`, `src/config/diagnostics.ts`, and `src/copy/assessments.*.ts`.
3. Define clean Port interfaces (`IAssessmentDispatchRepository`, `IAssessmentLedgerRepository`, `IAssessmentSyncProjector`) and implement MariaDB repositories + `ERPNextAssessmentSyncProjector` (idempotent `Vital Signs` + safe-field `Patient Assessment`, updating `sync_status_json` per target).

### Phase 2: Webhook Security, Retry-Safe Lock, Ingestion & Conflict Backfill
1. Refactor `POST /api/webhooks/assessments` (`route.ts`) + `FilloutAdapter` to read raw body once, fail closed (`500`) if `FILLOUT_WEBHOOK_SECRET` is unset outside tests, validate HMAC-SHA256 (or configured shared secret) via `crypto.timingSafeEqual`, deduplicate against both Redis and `patient_assessments.external_submission_id`, and **release Redis lock `assessment-webhook:${submissionId}` on errors** before returning HTTP `500`.
2. Update `resolvePatientIdentity()` to distinguish HTTP 404 (`APPOINTMENT_NOT_FOUND`) vs transient ERPNext outage during `Patient Appointment` cross-checks.
3. Update `ingestAssessmentAction()` to persist all Conflict & Resolved assessments into `patient_assessments` (including raw unmapped questions fallback) and execute `ERPNextAssessmentSyncProjector` when `patientId !== null`.
4. Update `resolveAssessmentConflictAction()` and `approveAssessmentAction()` to validate optimistic `version`, save `staffNotes` + `reviewedBy` + `reviewedAt`, backfill ERPNext `Vital Signs` + `Patient Assessment` when binding a conflict patient, link `appointment_assessment_dispatches.submitted_assessment_id`, and log audit entries.
5. Add `scripts/verify-fillout-config.ts` so live `evu5SnvQzaus` Section 2–6 widget IDs can be audited cleanly against Fillout API or sample payloads.

### Phase 3: Outbound Booking Link Generation, Notification Templates & Dispatch Pipeline
1. Register `'assessment_invitation'` in `src/modules/notifications/types.ts` and `templates.ts`; fix `TEMPLATES.appointment_reminder` (`{{bookingSequenceNumber}}`) across `bookAppointment`, `rescheduleAppointment`, and `processEndOfDayNoShows`.
2. Replace `console.log` in `AssessmentDispatcherService.dispatchAssessmentInvitation()` with real `CommunicationService` calls (`whatsapp` when mobile exists; `email` only when email is non-synthetic `!*@portal.nutri-shift.com`), updating `appointment_assessment_dispatches` (`sent | partial | skipped_no_provider | failed`).
3. Update `bookAppointment()` and the 3 booking Server Actions (`receptionBookAppointmentAction`, `bookAppointmentAction`, `publicBookAppointmentAction`) to return `assessmentUrl` + `dispatchStatus` and fire `onAppointmentScheduledListener()` cleanly post-creation; add manual resend action (`dispatchAssessmentLinkAction`) for reception/care staff.

### Phase 4: Unified Admin Review UI, Booking Link Actions, Patient Portal Truthfulness & Authorized Cleanup
1. Create shared `<AssessmentLinkActions />` and wire it into `BookingSuccessView`, `QuickAppointmentDialog`, `QuickBookingForm`, `AppointmentsDirectory`, `PatientAppointmentsList`, `PublicBookingWizard`, `AppointmentBookingModal`, and `AppointmentsWidget`.
2. Upgrade `/admin/online-care/assessments`, `/admin/online-care/assessments/[id]`, `/admin/clinic-care/assessments`, and `AssessmentsQueueView` to consume `patient_assessments`, mount `ConflictResolutionDialog`, and provide **Mark In Review** / **Approve** / **Staff Notes** actions.
3. Create nested route `/admin/patients/[id]/assessments/page.tsx` and add it to `PatientProfileNav`.
4. Remove hardcoded sample vitals (`155` / `47.84`) from `UnifiedPortalApp` (showing an honest empty state + pending assessment link CTA instead) and clean up `PublicHomeAuthBox` fake Magic Link `setTimeout` stub.
5. Upon explicit user approval under `AGENTS.md` §4, remove dead/orphaned `src/lib/erpnext/assessments.ts`, `AssessmentAuditView.tsx`, `AssessmentPreviewDrawer.tsx`, and `getAssessmentAuditListAction()`, updating `care-fail-loud.test.ts` accordingly.

---

## Authorization & Breaking Changes Notice (`AGENTS.md` §4)

The following cleanup removals intentionally eliminate dead/orphaned or conflicting code and require explicit user confirmation before Phase 4 execution (or before running `/speckit-tasks` if you wish to defer removal):
1. **Delete legacy `src/lib/erpnext/assessments.ts`** (`upsertPatientAssessmentDoc`, unused outside itself, bypasses schema verification).
2. **Delete orphaned duplicate UI files** (`AssessmentAuditView.tsx`, `AssessmentPreviewDrawer.tsx`) and deprecate `getAssessmentAuditListAction()` (covered by `getFilteredAssessmentsAction` backed by the unified MariaDB ledger).
3. **Update `PublicHomeAuthBox.tsx` Magic Link tab** (remove non-functional `setTimeout` fake email confirmation UI).
4. **Confirm Fillout Webhook Auth Header Policy** (`x-fillout-signature` HMAC-SHA256 vs shared secret header in your Fillout webhook configuration) and **confirm live Fillout widget IDs** for `evu5SnvQzaus` Sections 2–6 (run `scripts/verify-fillout-config.ts` with `FILLOUT_API_KEY` or sample payload).

---

## Complexity Tracking

> No Constitution violations remain after Phase 1 design. Adding two MariaDB tables mirrors Feature `054` (`service_reports`) directly to respect Principle IV (never altering Frappe core schemas without authorized seeders) while solving Conflict (`patient_id = NULL`) durability cleanly.
