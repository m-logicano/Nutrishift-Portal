# Tasks: End-to-End Appointment-to-Assessment Dispatch, Webhook Reliability, Persistent Ledger & Unified Review UI

**Input**: Design documents from `specs/057-assessment-pathway-fixes/`  
**Prerequisites**: [`plan.md`](./plan.md), [`spec.md`](./spec.md), [`research.md`](./research.md), [`data-model.md`](./data-model.md), [`contracts/assessment-pathway-fix.contract.ts`](./contracts/assessment-pathway-fix.contract.ts), [`quickstart.md`](./quickstart.md)  
**Tests**: Included per Project Constitution Core Principle VII (TDD & Verification Gate). Write/verify failing tests before corresponding implementations.  
**Organization**: Tasks are grouped by user story (`US1`..`US4`) so each story is independently implementable and testable.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, zero incomplete dependencies)
- **[Story]**: Maps task to User Story (`[US1]`..`[US4]`) from [`spec.md`](./spec.md); Setup, Foundational, and Polish phases omit `[Story]`

---

## Phase 1: Setup (Centralized Configuration, Routes & Copy)

**Purpose**: Eliminate inline magic values (Constitution Principle II) by centralizing Fillout query keys, webhook security policies, nested routes, and localized copy before writing core logic.

- [X] T001 Extend centralized Fillout URL parameter keys (`appointmentKey: 'appointment'`, `codeKey`, `phoneKey`, `nameKey`), webhook signature header/fail-closed policy (`ASSESSMENT_CONFIG.webhook`), dispatch channel policy, and identity cross-check policy in `src/config/assessments.ts`
- [X] T002 [P] Add `appointmentKey: 'appointment'` to `evu5SnvQzausConfig.urlParams` and annotate clinical flag / Sections 2–6 widget audit metadata in `src/config/forms/evu5SnvQzaus.config.ts`
- [X] T003 [P] Register nested `patientAssessments` route helper (`/admin/patients/${encodeURIComponent(patientId)}/assessments`) inside `DIAGNOSTICS_CONFIG.routes` in `src/config/diagnostics.ts`
- [X] T004 [P] Add localized UI copy keys for booking assessment link actions (`Copy Link`, `Open Survey`, `Send via WhatsApp`), dispatch badges (`pending`, `sent`, `partial`, `skipped_no_provider`, `failed`), review transitions (`Mark In Review`, `Approve`, `Staff Notes`), conflict backfill errors, and empty portal vitals CTA in `src/copy/assessments.ar.ts` and `src/copy/assessments.en.ts`

---

## Phase 2: Foundational (Durable MariaDB Ledger & Domain Ports)

**Purpose**: Establish the authoritative MariaDB schema, Zod boundary contracts, and repository/projector ports that all user stories rely on while protecting ERPNext Healthcare `ERPNEXT_VERIFIED_FIELDS`.

**⚠️ CRITICAL**: No User Story work should begin until Phase 2 is complete.

- [X] T005 Create MariaDB migration `src/server/db/migrations/034-create-patient-assessments-table.sql` defining `appointment_assessment_dispatches` (`id` CHAR(36) PK, `appointment_id` VARCHAR(140) UNIQUE, `patient_id` VARCHAR(140), `patient_name` VARCHAR(255), `patient_phone` VARCHAR(64) NULL, `patient_email` VARCHAR(255) NULL, `form_id` VARCHAR(64), `assessment_url` TEXT, `primary_channel` ENUM(`whatsapp`,`email`), `dispatch_status` ENUM(`pending`,`sent`,`partial`,`skipped_no_provider`,`failed`), `channel_results_json` JSON, `provider_message_id` VARCHAR(140) NULL, `attempt_count` INT DEFAULT 0, `last_error` TEXT NULL, `submitted_assessment_id` CHAR(36) NULL, `last_dispatched_at` DATETIME NULL, `created_at` DATETIME, `updated_at` DATETIME) and `patient_assessments` (`id` CHAR(36) PK, `external_submission_id` VARCHAR(140) UNIQUE, `form_id` VARCHAR(64), `appointment_id` VARCHAR(140) NULL, `dispatch_id` CHAR(36) NULL, `patient_id` VARCHAR(140) NULL for unresolved conflicts, `patient_name_submitted` VARCHAR(255) NULL, `patient_phone_submitted` VARCHAR(64) NULL, `patient_email_submitted` VARCHAR(255) NULL, `status` ENUM(`Submitted`,`In_Review`,`Approved`,`Archived`,`Conflict`), `modality` ENUM(`online-care`,`physical-clinic`,`unassigned`), `assessment_type` ENUM(`intake`,`weekly_checkin`,`monthly_reassessment`), `identity_tier` VARCHAR(64), `conflict_reason` VARCHAR(128) NULL, `warnings_json` JSON, `vitals_json` JSON, `clinical_flags_json` JSON, `sections_json` JSON, `raw_unmapped_json` JSON, `sync_status_json` JSON, `erpnext_assessment_name` VARCHAR(140) NULL, `erpnext_vitals_name` VARCHAR(140) NULL, `staff_notes` TEXT NULL, `reviewed_by` VARCHAR(140) NULL, `reviewed_at` DATETIME NULL, `version` INT DEFAULT 1, `submitted_at` DATETIME, `created_at` DATETIME, `updated_at` DATETIME) with unique/composite indexes
- [X] T006 Register `'034-create-patient-assessments-table.sql'` in `MIGRATION_FILES` inside `src/server/db/seed-platform-defaults.ts` (depends on T005)
- [X] T007 [P] Add runtime Zod schemas matching [`contracts/assessment-pathway-fix.contract.ts`](./contracts/assessment-pathway-fix.contract.ts) (`DispatchStatusSchema`, `ChannelDeliveryOutcomeSchema`, `AppointmentAssessmentDispatchSchema`, `BookingAssessmentLinkSummarySchema`, `SyncTargetStateSchema`, `AssessmentSyncStateSchema`, `ClinicalFlagsSchema`, `PatientAssessmentLedgerEntrySchema`, `TransitionAssessmentReviewInputSchema`, `staffNotes` max 4000) in `src/modules/assessments/domain/assessment.types.ts`
- [X] T008 [P] Define SOLID repository and sync projector port interfaces (`IAssessmentDispatchRepository`, `IAssessmentLedgerRepository`, `IAssessmentSyncProjector`) in `src/modules/assessments/application/ports/assessment.ports.ts`
- [X] T009 Implement `MariaDbAssessmentDispatchRepository` (`upsertInitial`, `markAttemptOutcome`, `linkSubmission`, `findByAppointmentId`, `findByPatientId`) using `getMariaDbPool()`, `assertMariaDbOrTest()`, and Cairo `formatMariaDbDateTime()` (`YYYY-MM-DD HH:mm:ss`) in `src/modules/assessments/infrastructure/repositories/assessment-dispatch.repo.ts` (depends on T005, T007, T008)
- [X] T010 [P] Implement `MariaDbAssessmentLedgerRepository` (`existsByExternalSubmissionId`, `create`, `findById`, `findByPatientId`, `listQueue`, `transitionStatusWithLock` enforcing `WHERE id = ? AND version = ?` and rejecting approval of unresolved `'Conflict'` rows without `patientId`, `updateSyncStatus`) in `src/modules/assessments/infrastructure/repositories/assessment-ledger.repo.ts` (depends on T005, T007, T008)

**Checkpoint**: MariaDB migration, Zod contracts, and ledger repositories ready — User Stories `US1`, `US2`, and `US3` can proceed cleanly.

---

## Phase 3: User Story 1 — Hydrated Assessment Link Dispatch & UI Sharing Immediately After Booking (Priority: P1) 🎯 MVP

**Goal**: Generate and persist a personalized hydrated Fillout URL on every appointment booking (`reception`, `portal`, `public`), automatically dispatch WhatsApp & real Email invitations (explicitly skipping `*@portal.nutri-shift.com`), fix notification template variables, and surface Copy / Open / WhatsApp Send UI actions everywhere bookings appear.

**Independent Test**: Book through `receptionBookAppointmentAction`, `bookAppointmentAction`, and `publicBookAppointmentAction`; verify returned `assessmentUrl` (`?code=...&appointment=...&phone=...&name=...`), verify `appointment_assessment_dispatches` state (`sent` / `partial` / `skipped_no_provider` / `failed`), verify `TEMPLATES.appointment_reminder` renders `bookingSequenceNumber`, and confirm `<AssessmentLinkActions />` renders on booking confirmations and appointment lists.

### Tests for User Story 1

> **NOTE: Write these tests FIRST and verify they FAIL before implementation.**

- [X] T011 [P] [US1] Add unit tests verifying `TEMPLATES.appointment_reminder` renders `bookingSequenceNumber` (no empty `{{queueToken}}` token) and `TEMPLATES.assessment_invitation` renders the personalized `assessmentUrl` in `src/modules/notifications/__tests__/templates.test.ts`
- [X] T012 [P] [US1] Expand unit tests for `AssessmentDispatcherService` covering `ICommunicationService` WhatsApp dispatch, intentional skipping of `*@portal.nutri-shift.com` synthetic emails, explicit `skipped_no_provider` / `failed` return values (no fake `sent`), and dispatch ledger updates in `src/modules/assessments/application/__tests__/dispatch-assessment-link.service.test.ts`
- [X] T013 [P] [US1] Add unit tests for `bookAppointment()` verifying synchronous `assessmentUrl` return, initial `appointment_assessment_dispatches` row creation, async `onAppointmentScheduledListener()` invocation without blocking booking confirmation on provider errors, and fixed reminder template payload in `src/modules/appointments/application/__tests__/book-appointment-dispatch.test.ts`

### Implementation for User Story 1

- [X] T014 [US1] Add `'assessment_invitation'` to notification type enum in `src/modules/notifications/types.ts`, register `TEMPLATES.assessment_invitation`, and replace `{{queueToken}}` with `{{bookingSequenceNumber}}` (+ optional `assessmentUrl` block) in `TEMPLATES.appointment_reminder` inside `src/modules/notifications/templates.ts` (depends on T011)
- [X] T015 [P] [US1] Align reminder notification data (`bookingSequenceNumber`) in `src/modules/appointments/application/reschedule-appointment.action.ts` and `src/modules/appointments/application/process-no-shows.job.ts` with updated `TEMPLATES.appointment_reminder` (depends on T014)
- [X] T016 [US1] Replace `console.log` stub in `AssessmentDispatcherService.dispatchAssessmentInvitation()` with real omnichannel delivery via `CommunicationService.sendMessage` (`sourceModule: 'assessments'`, idempotency key per appointment + channel + attempt, explicit skip check for `*@portal.nutri-shift.com`, updating `MariaDbAssessmentDispatchRepository`) in `src/modules/assessments/application/dispatch-assessment-link.service.ts` (depends on T009, T012, T014)
- [X] T017 [US1] Update `onAppointmentScheduledListener()` in `src/modules/appointments/application/listeners/appointment-scheduled.listener.ts` to accept `patientEmail`, `tenantId`, and `branchId`, invoke `AssessmentDispatcherService`, and persist explicit dispatch failure telemetry via `MariaDbAssessmentDispatchRepository` on catch (depends on T016)
- [X] T018 [US1] Update `bookAppointment()` in `src/modules/appointments/application/book-appointment.action.ts` to generate `assessmentUrl` synchronously, create the initial `appointment_assessment_dispatches` row (`pending`), trigger `onAppointmentScheduledListener()` post-commit (`void ...catch`), include `bookingSequenceNumber` + `assessmentUrl` in reminder notification payload, and return additive `assessmentUrl` + `assessmentDispatchStatus` (depends on T009, T013, T014, T017)
- [X] T019 [US1] Return `assessmentUrl` and `assessmentDispatchStatus` from `receptionBookAppointmentAction()` (`src/actions/admin.ts`), `bookAppointmentAction()` (`src/actions/appointments.ts`), and `publicBookAppointmentAction()` (`src/actions/public-booking.ts`), and add `dispatchAssessmentLinkAction(ManualDispatchActionInput)` in `src/actions/care.ts` with `requireStaff` authorization + Zod validation (depends on T016, T018)
- [X] T020 [US1] Create reusable `<AssessmentLinkActions />` component displaying dispatch status badge (`pending | sent | partial | skipped_no_provider | failed`) and Copy Link, Open Survey, and Send via WhatsApp (`dispatchAssessmentLinkAction`) buttons in `src/components/assessments/AssessmentLinkActions.tsx` (depends on T004, T019)
- [X] T021 [P] [US1] Surface `assessmentUrl` and `<AssessmentLinkActions />` across admin reception booking and directory components: `src/components/admin/QuickBookingForm.tsx`, `src/components/admin/QuickAppointmentDialog.tsx`, `src/components/admin/BookingSuccessView.tsx`, `src/components/admin/AppointmentsDirectory.tsx`, and `src/components/admin/patients/PatientAppointmentsList.tsx` (depends on T020)
- [X] T022 [P] [US1] Surface `assessmentUrl` and immediate "Start Health Assessment Now" CTA across patient/customer booking views: `src/components/public/PublicBookingWizard.tsx`, `src/components/portal/AppointmentBookingModal.tsx`, and `src/components/portal/AppointmentsWidget.tsx` (depends on T020)

**Checkpoint**: User Story 1 complete — every booking produces a tracked, shareable, omnichannel-dispatched assessment link.

---

## Phase 4: User Story 2 — Fail-Closed Webhook Ingestion, Retry-Safe Idempotency & Persistent Conflict-Safe Storage (Priority: P1)

**Goal**: Authenticate Fillout webhooks fail-closed via raw-body HMAC-SHA256 / secret verification, release Redis idempotency locks on `500` failures so Fillout retries succeed, handle missing appointment cross-checks explicitly, and persist all submissions (including unresolved `Conflict` rows) into MariaDB with idempotent ERPNext multi-target sync.

**Independent Test**: POST unsigned, tampered, duplicate, and simulated-500 payloads to `/api/webhooks/assessments`; confirm HTTP `500`/`401` rejections, Redis lock release on failure allowing retry `200`, `CONFLICT_UNREGISTERED` persistence in `patient_assessments` with `patient_id = NULL`, and verified-field `Vital Signs` + `Patient Assessment` sync telemetry in `sync_status_json`.

### Tests for User Story 2

> **NOTE: Write these tests FIRST and verify they FAIL before implementation.**

- [X] T023 [P] [US2] Write webhook security & retry integration tests for `POST /api/webhooks/assessments` (`500` when `FILLOUT_WEBHOOK_SECRET` unset outside test env, `401` on invalid raw-body HMAC `x-fillout-signature`, Redis lock deleted on `500` error so subsequent retry succeeds, and `200 duplicate` via MariaDB dedup) in `src/app/api/webhooks/assessments/__tests__/route.test.ts`
- [X] T024 [P] [US2] Write ingestion & projector unit tests covering explicit `APPOINTMENT_NOT_FOUND` (404) vs transient ERPNext error handling in `resolvePatientIdentity()`, Tier 3 Conflict persistence (`patient_id = NULL`, `erpnext_assessment = 'skipped_conflict'`), raw unmapped questions fallback preservation, and idempotent `Vital Signs` + `Patient Assessment` sync in `src/modules/assessments/application/__tests__/ingest-and-sync.test.ts`

### Implementation for User Story 2

- [X] T025 [P] [US2] Implement `verifyFilloutWebhookRequest(headers, rawBody, env)` using `crypto.timingSafeEqual` over raw request body HMAC-SHA256 (`x-fillout-signature`, hex & `sha256=` prefix) + fail-closed `500` when `FILLOUT_WEBHOOK_SECRET` is unset (`NODE_ENV !== 'test'`) in `src/modules/assessments/infrastructure/adapters/fillout.adapter.ts` (depends on T001, T023)
- [X] T026 [P] [US2] Update `src/modules/assessments/domain/vitals-extractor.ts` to capture `rawUnmappedQuestions` alongside typed `AssessmentVitals`, `ClinicalFlags`, and 6-section mapping so zero patient answers are discarded (depends on T007)
- [X] T027 [US2] Implement `ERPNextAssessmentSyncProjector` syncing `Vital Signs` (when `weightKg`/`heightCm` present and unsynced) and verified-field `Patient Assessment` (`patient`, `assessment_datetime`, `assessment_template`, `assessment_description` only — keeping `ERPNEXT_VERIFIED_FIELDS.patientAssessment` untouched) and recording per-target `sync_status_json` in `src/modules/assessments/infrastructure/sync/erpnext-assessment-sync.projector.ts` (depends on T008, T010, T024)
- [X] T028 [P] [US2] Update `resolvePatientIdentity()` in `src/modules/patients/application/resolve-patient-identity.ts` to separate HTTP 404 (`APPOINTMENT_NOT_FOUND` warning/conflict policy) from transient 5xx ERPNext failures (`APPOINTMENT_VERIFICATION_UNAVAILABLE`) instead of swallowing errors silently (depends on T001, T024)
- [X] T029 [US2] Refactor `ingestAssessmentAction()` in `src/modules/assessments/application/ingest-assessment.action.ts` to persist every normalized submission (including `Conflict` with `patient_id = NULL`) via `MariaDbAssessmentLedgerRepository`, link matching `appointment_assessment_dispatches.submitted_assessment_id`, and invoke `ERPNextAssessmentSyncProjector` when `patientId !== null` (depends on T009, T010, T026, T027, T028)
- [X] T030 [US2] Refactor `POST /api/webhooks/assessments` in `src/app/api/webhooks/assessments/route.ts` to read raw body once via `req.text()`, enforce `verifyFilloutWebhookRequest()`, check MariaDB dedup (`existsByExternalSubmissionId`), acquire `assessment-webhook:${submissionId}` Redis lock, and delete the lock explicitly in `catch`/error paths before returning HTTP `500` (depends on T010, T023, T025, T029)

**Checkpoint**: User Story 2 complete — Fillout ingestion is fail-closed, retry-safe, conflict-resilient, and stores durable MariaDB records with per-target ERPNext sync telemetry.

---

## Phase 5: User Story 3 — Unified Admin Review Queue, Conflict Resolution Workflow & Patient Chart Visibility (Priority: P1)

**Goal**: Connect active App Router admin assessment routes (`/admin/online-care/assessments`, `/admin/online-care/assessments/[id]`, `/admin/clinic-care/assessments`) and new patient nested route (`/admin/patients/[id]/assessments`) to the MariaDB ledger with live vitals, clinical alerts, Conflict Resolution + `Vital Signs` backfill, and Clinical Approval actions.

**Independent Test**: Load `/admin/online-care/assessments?status=Conflict`, trigger `ConflictResolutionDialog` with `staffNotes`, confirm status becomes `'Submitted'` and ERPNext `Vital Signs` + `Patient Assessment` sync in `sync_status_json`, approve on `[id]` detail view (`Approved` + `reviewedBy` + `reviewedAt` + audit log), and verify `/admin/patients/[id]/assessments` renders patient-scoped assessments.

### Tests for User Story 3

> **NOTE: Write these tests FIRST and verify they FAIL before implementation.**

- [X] T031 [P] [US3] Write unit/integration tests for `resolveAssessmentConflictAction()`, `approveAssessmentAction()`, and `transitionAssessmentStatusAction()` verifying optimistic lock `version` checks, `staffNotes` + `reviewedBy` persistence, ERPNext `Vital Signs` + `Patient Assessment` backfill on conflict resolution, and audit attribution while keeping `care-fail-loud.test.ts` & `clinic-care.test.tsx` green in `src/modules/assessments/application/__tests__/review-and-conflict.test.ts`

### Implementation for User Story 3

- [X] T032 [US3] Update `resolveAssessmentConflictAction()` in `src/modules/assessments/application/resolve-conflict.action.ts` to enforce optimistic `version` check (`WHERE id = ? AND version = ?`), persist `staffNotes`, bind resolved `patientId`, promote status to `'Submitted'`, invoke `ERPNextAssessmentSyncProjector` to backfill `Vital Signs` + `Patient Assessment`, link `appointment_assessment_dispatches`, and write an immutable audit entry (depends on T010, T027, T031)
- [X] T033 [US3] Update `approveAssessmentAction()` and add `transitionAssessmentStatusAction(TransitionAssessmentReviewInput)` (`In_Review` | `Approved` | `Archived`) in `src/actions/online-care.ts` backed by `MariaDbAssessmentLedgerRepository.transitionStatusWithLock()` + ERPNext sync check + staff audit logging (depends on T010, T027, T031)
- [X] T034 [P] [US3] Update assessment list/detail read methods in `src/modules/care/infrastructure/erpnext-care.gateway.ts` (keeping `ERPNEXT_VERIFIED_FIELDS.patientAssessment` list query fields unmodified to preserve HTTP 417 protection) to hydrate real `status`, `vitals_json`, `clinical_flags_json`, `conflict_reason`, `warnings_json`, and `version` from `MariaDbAssessmentLedgerRepository` enriched with ERPNext patient metadata (depends on T010)
- [X] T035 [US3] Upgrade `src/components/admin/care/AssessmentsQueueView.tsx`, `src/app/admin/online-care/assessments/page.tsx`, and `src/app/admin/clinic-care/assessments/page.tsx` to display Conflict badge counts, conflict reasons, clinical alert indicators, parsed Weight/BMI values, and an inline `ConflictResolutionDialog` trigger on `'Conflict'` rows (depends on T032, T034)
- [X] T036 [US3] Upgrade `src/app/admin/online-care/assessments/[id]/page.tsx` (and client action bar) to load MariaDB ledger sections + `rawUnmappedQuestions` fallback, display `sync_status_json` badges, and wire **Mark In Review**, **Approve Assessment**, **Staff Notes**, and `ConflictResolutionDialog` controls (depends on T032, T033)
- [X] T037 [P] [US3] Create nested App Router route `src/app/admin/patients/[id]/assessments/page.tsx` displaying patient-scoped assessments and dispatch tracking history, and register the **Assessments** link (`DIAGNOSTICS_CONFIG.routes.patientAssessments`) in `src/components/admin/patients/PatientProfileNav.tsx` (depends on T003, T009, T010)

**Checkpoint**: User Story 3 complete — clinical staff can filter conflicts, resolve patient identity with automatic ERPNext backfill, approve assessments, and inspect patient assessment history inside the nested profile route.

---

## Phase 6: User Story 4 — Portal Truthfulness, Onboarding Alignment & Fillout Schema Verification Tooling (Priority: P2)

**Goal**: Eliminate hardcoded demo vitals (`155` kg / `47.84` BMI) and fake `setTimeout` Magic Link UI in the customer portal, and provide a Fillout configuration audit CLI so Sections 2–6 widget IDs can be verified against live form data without guessing.

**Independent Test**: Render `UnifiedPortalApp` with zero `vitalSigns` (verify honest empty state + pending assessment prompt, zero `155` / `47.84` strings) and run `npx tsx scripts/verify-fillout-config.ts --sample ...` to produce a `VerifyFilloutConfigResult` JSON/console report.

### Tests for User Story 4

- [X] T038 [P] [US4] Write component test verifying `UnifiedPortalApp` renders an honest empty state (zero `155` / `47.84` hardcoded demo rows) when `vitalSigns` is empty and displays pending assessment CTA when an open dispatch link exists in `src/components/portal/__tests__/UnifiedPortalApp-empty-vitals.test.tsx`

### Implementation for User Story 4

- [X] T039 [US4] Remove hardcoded demo weight/BMI rows (`155` / `47.84`) from `src/components/portal/UnifiedPortalApp.tsx` and render an honest empty-state panel plus pending assessment survey CTA when an unsubmitted assessment link exists (depends on T020, T038)
- [X] T040 [P] [US4] Replace the non-functional `setTimeout` Magic Link stub in `src/components/portal/PublicHomeAuthBox.tsx` with truthful supported sign-in options per user confirmation (covers FR-011)
- [X] T041 [P] [US4] Create CLI script `scripts/verify-fillout-config.ts` supporting `--live` (via `FILLOUT_API_KEY`) or `--sample <json-path>` to output `VerifyFilloutConfigResult` highlighting mapped, missing/placeholder, and unmapped Fillout question IDs for `evu5SnvQzausConfig` (depends on T002)

**Checkpoint**: User Story 4 complete — portal never displays fake patient vitals and engineering can audit live Fillout widget mappings cleanly.

---

## Phase 7: Polish, Approval-Gated Cleanup & Final Verification Gate

**Purpose**: Remove approved legacy/orphaned code (`AGENTS.md` §4), validate all `quickstart.md` scenarios end-to-end, and execute the mandatory repository verification gate.

- [X] T042 **[Approval-Gated Cleanup per `AGENTS.md` §4 & `plan.md`]** After user confirms written approval for breaking removals, delete unused `src/lib/erpnext/assessments.ts`, orphaned `src/components/admin/online-care/AssessmentAuditView.tsx`, orphaned `src/components/admin/online-care/AssessmentPreviewDrawer.tsx`, and unused `getAssessmentAuditListAction()` in `src/actions/online-care.ts`, and align `src/actions/__tests__/care-fail-loud.test.ts` while preserving all fail-loud assertions on active actions
- [X] T043 Validate end-to-end scenarios from `specs/057-assessment-pathway-fixes/quickstart.md` including existing guard tests (`pnpm test src/actions/__tests__/care-fail-loud.test.ts src/app/admin/clinic-care/__tests__/clinic-care.test.tsx`) and `scripts/verify-fillout-config.ts` (depends on T021–T042)
- [ ] T044 Run mandatory final verification gate `pnpm lint && pnpm type-check && pnpm test && pnpm build` and confirm zero failures, zero TypeScript/lint errors, and zero skipped regression tests (depends on T042, T043)

---

## Dependencies & Execution Order

### Phase Dependencies

1. **Phase 1 (Setup)** → No prerequisites; `T002`, `T003`, `T004` run in parallel with/after `T001`.
2. **Phase 2 (Foundational)** → Depends on `T001`, `T003`. **BLOCKS all User Stories (`US1`–`US4`)**.
3. **Phase 3 (`US1`)**, **Phase 4 (`US2`)**, **Phase 5 (`US3`)** → Depend on Phase 2 completion.
   - `US1` (Outbound Dispatch & UI Link Sharing) and `US2` (Webhook Auth, Ledger Ingestion & Sync Projector) can execute concurrently after Phase 2 (`T009`, `T010`).
   - `US3` (Queue UI, Conflict Backfill, Approval & Patient Chart Route) depends on `T010` + `T027` (`ERPNextAssessmentSyncProjector`) from `US2`.
4. **Phase 6 (`US4`)** → `T038`/`T039` rely on `<AssessmentLinkActions />` (`T020` in `US1`); `T040` and `T041` can start independently right after Phase 1.
5. **Phase 7 (Polish & Verification)** → Depends on `US1`–`US4` completion and user confirmation for `T042`.

### Within Each User Story

1. Author unit/integration tests FIRST and observe failure (TDD).
2. Implement domain/adapter/repository layers before application Server Actions.
3. Implement Server Actions before Client Components & App Router pages.
4. Confirm story-level independent tests pass before advancing.

---

## Parallel Opportunities

- **Setup (Phase 1)**: Run `T002`, `T003`, and `T004` in parallel alongside `T001`.
- **Foundational (Phase 2)**: Run `T007` and `T008` in parallel after `T005`; run `T009` and `T010` in parallel once `T005`, `T007`, and `T008` finish.
- **US1**: Run test tasks `T011`, `T012`, `T013` together; once `T020` (`AssessmentLinkActions`) finishes, run `T021` (admin views) and `T022` (public/portal views) in parallel.
- **US2**: Run `T023` and `T024` tests together; run `T025`, `T026`, `T028` adapters/domain extractors in parallel before wiring `T029` and `T030`.
- **US3**: After `T032` & `T033`, run `T035` (queues), `T036` (`[id]` detail), and `T037` (patient chart nested route) concurrently.
- **US4**: Run `T038`, `T040`, and `T041` in parallel.

---

## Parallel Example: User Story 1 & User Story 2 Startup (After Phase 2)

```bash
# US1 TDD suite in parallel:
Task: "T011 [P] [US1] Notification template tests in src/modules/notifications/__tests__/templates.test.ts"
Task: "T012 [P] [US1] Dispatcher service tests in src/modules/assessments/application/__tests__/dispatch-assessment-link.service.test.ts"
Task: "T013 [P] [US1] Book appointment dispatch tests in src/modules/appointments/application/__tests__/book-appointment-dispatch.test.ts"

# US2 TDD suite & independent adapters in parallel:
Task: "T023 [P] [US2] Webhook HMAC & lock-release tests in src/app/api/webhooks/assessments/__tests__/route.test.ts"
Task: "T024 [P] [US2] Identity & projector sync tests in src/modules/assessments/application/__tests__/ingest-and-sync.test.ts"
Task: "T026 [P] [US2] Preserve rawUnmappedQuestions in src/modules/assessments/domain/vitals-extractor.ts"
```

---

## Implementation Strategy

### MVP First (`US1` + `US2` Core Loop)

1. Complete **Phase 1 (Setup)** + **Phase 2 (Foundational)** → MariaDB ledger & dispatch tables exist cleanly.
2. Complete **Phase 3 (`US1`)** → Bookings generate hydrated links, dispatch via WhatsApp/real Email, and expose UI buttons to Copy / Open / Send.
3. Complete **Phase 4 (`US2`)** → Webhook validates HMAC signatures fail-closed, releases locks on failures, and saves responses + conflicts durably.
4. **STOP & VALIDATE**: Test complete Booking → Fillout → Webhook → MariaDB + ERPNext Vital Signs loop.

### Incremental Completion

5. Complete **Phase 5 (`US3`)** → Admin Queue, Conflict Resolution backfill, Clinical Approval, and Patient Chart tab become live.
6. Complete **Phase 6 (`US4`)** → Portal removes hardcoded sample vitals and Fillout widget verification CLI runs cleanly.
7. Complete **Phase 7 (Polish)** → Apply approved dead-code cleanup (`T042`) and pass `pnpm lint && pnpm type-check && pnpm test && pnpm build` (`T044`).
