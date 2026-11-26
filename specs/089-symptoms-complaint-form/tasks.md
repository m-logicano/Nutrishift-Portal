# Tasks: 3-Symptoms Complaint Fillout Form Integration

**Input**: Design documents from `/specs/089-symptoms-complaint-form/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/`  
**Branch**: `089-symptoms-complaint-form`  

---

## Phase 1: Foundational & Database Seeds (Priority: P1)

**Purpose**: Database migration, catalog seeds, and centralized localization copy.

- [X] T001 [Foundational] Create MariaDB migration `src/server/db/migrations/042-seed-3-symptoms-complaint-form-and-rules.sql` inserting `3-symptoms-complain-form` into `assessment_forms` and `rule_seed_symptoms_follow_up_attach` into `assessment_assignment_rules`
- [X] T002 [P] [Foundational] Add Arabic and English copy entries in `src/copy/assessments.ar.ts` and `src/copy/assessments.en.ts` for 3-Symptoms Complaint Form titles, descriptions, and section labels
- [X] T003 [Foundational] Update `src/config/forms/seed-catalog.ts` with `SeedAssessmentForm` and `SeedAssignmentRule` definitions for `3-symptoms-complain-form`

---

## Phase 2: Schema Adapter & Registry (User Story 1 & 2 - Priority: P1) 🎯 MVP

**Goal**: Dedicated schema adapter extracting structured chief complaints and vitals from Fillout questions.

- [X] T004 [US2] Create unit test suite in `src/config/forms/__tests__/symptoms-complaint.adapter.test.ts` verifying extraction of up to 3 symptoms, severity scores, durations, aggravating factors, vitals, and empty payload resilience
- [X] T005 [US2] Implement `SymptomsComplaintSchemaAdapter` in `src/modules/assessments/infrastructure/adapters/symptoms-complaint.adapter.ts` implementing `ISymptomsComplaintSchemaAdapter`
- [X] T006 [US2] Register `SymptomsComplaintSchemaAdapter` under key `'symptoms_complaint_v1'` in `FormSchemaAdapterRegistry` in `src/config/forms/registry.ts`

---

## Phase 3: Webhook Ingestion & ERPNext Projection (User Story 3 - Priority: P1)

**Goal**: End-to-end webhook ingestion, MariaDB ledger persistence, identity resolution, and ERPNext projection.

- [X] T007 [US3] Create integration test in `src/app/api/webhooks/assessments/__tests__/symptoms-complaint.webhook.test.ts` verifying webhook signature validation, deduplication, identity resolution, and ledger persistence
- [X] T008 [US3] Verify and update `erpnextAssessmentSyncProjector` in `src/modules/assessments/infrastructure/sync/erpnext-assessment-sync.projector.ts` to format `chiefComplaints` into ERPNext `Patient Assessment` summary notes

---

## Phase 4: UI Dispatch & Database Execution (User Story 4 - Priority: P2)

**Goal**: Verify clinic desk dispatch and execute database migration against local MariaDB.

- [X] T009 [US4] Execute migration 042 on local MariaDB on port 3307 and verify database catalog records
- [X] T010 [US4] Verify `AppointmentAssessmentsModal` loads `3-symptoms-complain-form` with prefilled URL generation in `src/components/assessments/AppointmentAssessmentsModal.tsx`

---

## Phase 5: Verification & Quality Gate

**Goal**: Complete verification suite and ensure zero lint, type, test, or build regressions.

- [X] T011 Run focused unit and integration test suites: `pnpm test src/config/forms/__tests__/symptoms-complaint.adapter.test.ts` and `src/app/api/webhooks/assessments/__tests__/symptoms-complaint.webhook.test.ts`
- [X] T012 Execute complete verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`
