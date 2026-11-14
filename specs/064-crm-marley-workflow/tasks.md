# Tasks: 064-crm-marley-workflow

**Input**: Design documents from `specs/064-crm-marley-workflow/` (`spec.md`, `plan.md`) based on `nutrishift_crm_marley_workflow_plan.md`  
**Prerequisites**: `plan.md` (required), `spec.md` (required for user stories), `.specify/memory/constitution.md` (principles and invariants)  
**Tests**: Automated tests are specified for each user story to ensure full testability and prevent regressions.  
**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.  

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- All descriptions include exact file paths

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Shared project structure, schema definitions, and contract scaffolding

- [X] T001 Create feature contracts and workflow export directory in `specs/064-crm-marley-workflow/contracts/`
- [X] T002 [P] Define TypeScript domain interfaces and Zod schemas for patient lifecycle states and Marley assessment payload in `src/modules/online-care/contracts/online-care.contract.ts`
- [X] T003 [P] Define ERPNext custom field and setup payload configurations in `src/config/erpnext-crm-workflow.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure and base setup scripts that MUST be complete before ANY user story can be implemented

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T004 Implement ERPNext healthcare CRM setup script in `scripts/erpnext-finance/09-setup-marley-crm-assignment-and-workflow.js` to provision `custom_intake_hash` field, Workflow States, Workflow, Assignment Rule, and Notification
- [X] T005 [P] Register step 09 in centralized ERPNext orchestrator in `scripts/erpnext-finance/setup-all.js`
- [X] T006 [P] Implement multi-country phone normalizer utility in `src/modules/patients/domain/phone-normalizer.ts` with support for Egypt (`+201x`), Saudi Arabia (`+9665x`), E.164, and raw local formats
- [X] T007 [P] Add unit tests for multi-country phone normalizer in `src/modules/patients/domain/__tests__/phone-normalizer.test.ts`
- [X] T008 Add `custom_intake_hash` and updated medical fields to Patient schema and gateway interface in `src/modules/patients/domain/patient.types.ts`

**Checkpoint**: Foundation ready - user story implementation can now begin in parallel

---

## Phase 3: User Story 1 - Dynamic Dietitian Routing via ERPNext Assignment Rule & Notifications (Priority: P1) 🎯 MVP

**Goal**: Transition doctor routing out of fragile n8n code into ERPNext's native Assignment Rule (`Assign Dietitian`) on `Patient` with round-robin among active practitioners (`dr.nada.ahmed@nutri-shift.com`, `0101286655@portal.nutri-shift.com`), removing admin `nutrishift1@gmail.com`. Add ERPNext Notification on `Patient` (`event: Value Change`, `value_changed: _assign`) sending email alert with deep links to patient file.

**Independent Test**: Create an active Patient in ERPNext with no assignment payload; verify ERPNext assigns the patient via round-robin between active dietitians and dispatches the assignment notification email.

### Tests for User Story 1
- [X] T009 [P] [US1] Create integration test verifying ERPNext round-robin assignment rule and notification dispatch in `test/erpnext/assignment-rule-round-robin.test.ts`

### Implementation for User Story 1
- [X] T010 [US1] Implement Assignment Rule configuration logic in `scripts/erpnext-finance/09-setup-marley-crm-assignment-and-workflow.js` targeting DocType `Patient`, rule `Round Robin`, condition `doc.status == 'Active'`, with doctors `dr.nada.ahmed@nutri-shift.com` and `0101286655@portal.nutri-shift.com`
- [X] T011 [US1] Implement Notification creation logic in `scripts/erpnext-finance/09-setup-marley-crm-assignment-and-workflow.js` targeting DocType `Patient`, event `Value Change`, field `_assign`, channel `Email`, with deep link template
- [X] T012 [US1] Execute and verify assignment and notification configuration against live ERPNext instance via `scripts/erpnext-finance/09-setup-marley-crm-assignment-and-workflow.js`

**Checkpoint**: User Story 1 complete — ERPNext server-side auto-assigns active patients and emails dietitians without n8n intervention.

---

## Phase 4: User Story 2 - ERPNext Online Nutrition Patient Lifecycle State Machine (Priority: P1)

**Goal**: Configure ERPNext Workflow on `Patient` DocType (`Online Nutrition Patient Lifecycle`) with states: `New` → `Intake Sent` → `Under Follow-up` → `Graduated` / `Paused`, with role-governed transitions (`Start Intake`, `Begin Follow-up`, `Graduate`, `Pause`, `Resume`).

**Independent Test**: Transition a Patient from `New` to `Intake Sent`, `Under Follow-up`, `Paused`, `Under Follow-up`, and `Graduated` via ERPNext REST API and Desk UI.

### Tests for User Story 2
- [X] T013 [P] [US2] Create integration test for Patient lifecycle workflow state transitions in `test/erpnext/patient-lifecycle-workflow.test.ts`

### Implementation for User Story 2
- [X] T014 [US2] Implement Workflow State provisioning logic (`New`, `Intake Sent`, `Under Follow-up`, `Graduated`, `Paused`) in `scripts/erpnext-finance/09-setup-marley-crm-assignment-and-workflow.js`
- [X] T015 [US2] Implement Workflow definition creation (`Online Nutrition Patient Lifecycle`) with `doc_status: 0` and `Clinical Nutritionist` role permissions in `scripts/erpnext-finance/09-setup-marley-crm-assignment-and-workflow.js`
- [X] T016 [US2] Update portal patient creation payload to initialize `workflow_state: 'New'` in `src/modules/patients/infrastructure/erpnext-patient.gateway.ts`

**Checkpoint**: User Story 2 complete — Patient records adhere to a formal lifecycle state machine.

---

## Phase 5: User Story 3 - Multi-Country Phone Normalizer & Dual-Format Dedup Engine (Priority: P2)

**Goal**: Integrate multi-country phone normalizer into portal patient identity resolution and add dual-format query support so that formatting discrepancies (`+201012866559` vs `0101286655`) never cause duplicate patient creation.

**Independent Test**: Query patient identity with varied input formats (local, dashed, international); verify match against records stored in both normalized and un-normalized forms.

### Tests for User Story 3
- [X] T017 [P] [US3] Create integration test for dual-format phone candidate search in `src/modules/patients/application/__tests__/resolve-patient-identity-phone-formats.test.ts`

### Implementation for User Story 3
- [X] T018 [US3] Enhance `findPatientByPhone` in `src/modules/patients/infrastructure/erpnext-patient.gateway.ts` to accept array of formatted phone numbers (`[canonicalE164, rawLocal, digitsOnly]`) using Frappe `in` filter
- [X] T019 [US3] Update identity resolution pipeline to generate dual phone formats using `normalizePhoneDual` in `src/modules/patients/application/resolve-patient-identity.ts`
- [X] T020 [US3] Update phone sanitization and link formatting in `src/lib/phoneUtils.ts` to ensure compatibility across Arabic and Western numerals

**Checkpoint**: User Story 3 complete — Patient searches match across all local and international phone variations.

---

## Phase 6: User Story 4 - Marley Webhook Pipeline Refactor & Existing Patient Medical Data Update (Priority: P2)

**Goal**: Refactor the n8n assessment webhook pipeline: remove hardcoded doctor assignments (`Assign_Patient_to_Doctor_Desk`), add existing patient medical data update branch (`PUT /api/resource/Patient/{id}`), create clinical note, and update Google Sheet with IDs.

**Independent Test**: Trigger assessment webhook for existing patient; verify medical history, allergies, and occupation are updated, clinical note created, and doctor assignment handled server-side.

### Tests for User Story 4
- [X] T021 [P] [US4] Create mock assessment webhook test in `test/api/webhooks/marley-assessment-pipeline.test.ts`

### Implementation for User Story 4
- [X] T022 [US4] Implement `updatePatientMedicalData` method on `ERPNextPatientGateway` in `src/modules/patients/infrastructure/erpnext-patient.gateway.ts` to update `medical_history`, `allergies`, and `occupation`
- [X] T023 [US4] Remove `Assign_Patient_to_Doctor_Desk` node and doctor routing code from n8n workflow definition in `specs/064-crm-marley-workflow/contracts/marley-assessment-workflow.json`
- [X] T024 [US4] Add "Update Existing Patient" HTTP Request node on `Patient_Exists == true` branch in `specs/064-crm-marley-workflow/contracts/marley-assessment-workflow.json`
- [X] T025 [US4] Connect Clinical Note creation and Google Sheet write-back for both create and update branches in `specs/064-crm-marley-workflow/contracts/marley-assessment-workflow.json`

**Checkpoint**: User Story 4 complete — Marley assessment pipeline updates returning patients without data loss.

---

## Phase 7: User Story 5 - Lead Status Lifecycle Synchronization (Priority: P3)

**Goal**: Align CRM Lead status transitions in n8n and portal workflows with ERPNext valid statuses: `Lead` → `Interested` → `Converted`.

**Independent Test**: Process Zite registration followed by assessment; verify Lead moves from `Lead` to `Interested` to `Converted` without validation errors.

### Tests for User Story 5
- [X] T026 [P] [US5] Add unit test for Lead status lifecycle transitions in `test/modules/crm/lead-lifecycle.test.ts`

### Implementation for User Story 5
- [X] T027 [US5] Update Zite registration node in `specs/064-crm-marley-workflow/contracts/marley-assessment-workflow.json` to create Lead with status `Lead`
- [X] T028 [US5] Replace invalid status `"Qualified"` with `"Interested"` in the pre-assessment Lead update node in `specs/064-crm-marley-workflow/contracts/marley-assessment-workflow.json`
- [X] T029 [US5] Add post-patient-creation Lead status update node to `"Converted"` in `specs/064-crm-marley-workflow/contracts/marley-assessment-workflow.json`

**Checkpoint**: User Story 5 complete — Lead lifecycle aligns 100% with ERPNext native statuses.

---

## Phase 8: User Story 6 - Webhook Idempotency & Intake Dedup Guard (Priority: P3)

**Goal**: Compute deterministic MD5 hash of `normalized_phone + email + submission_date`, check `custom_intake_hash` before patient creation, and bypass duplicate webhook runs.

**Independent Test**: Deliver duplicate webhook payloads; verify second execution recognizes hash and halts without duplicate patient creation.

### Tests for User Story 6
- [X] T030 [P] [US6] Add unit test for MD5 intake dedup hash generation in `test/modules/online-care/intake-dedup-hash.test.ts`

### Implementation for User Story 6
- [X] T031 [US6] Implement `findPatientByIntakeHash` in `src/modules/patients/infrastructure/erpnext-patient.gateway.ts`
- [X] T032 [US6] Add intake hash calculation Code node and dedup check IF node in `specs/064-crm-marley-workflow/contracts/marley-assessment-workflow.json`
- [X] T033 [US6] Ensure `custom_intake_hash` is included in patient creation payload in `specs/064-crm-marley-workflow/contracts/marley-assessment-workflow.json` and `src/modules/patients/infrastructure/erpnext-patient.gateway.ts`

**Checkpoint**: User Story 6 complete — Webhook replays and retries are completely idempotent.

---

## Phase 9: User Story 7 - Legacy Patient Mobile Number One-Time Migration (Priority: P3)

**Goal**: Provide a safe, dry-run enabled migration script to normalize existing un-prefixed numbers on `Patient.mobile` and `Lead.mobile_no` in ERPNext.

**Independent Test**: Run migration script with `--dry-run` to output diff table, then execute live run to normalize legacy records.

### Implementation for User Story 7
- [X] T034 [P] [US7] Implement legacy phone migration script with dry-run and batching in `scripts/erpnext/migrate-legacy-patient-mobile.ts`
- [X] T035 [US7] Execute dry-run of phone migration against live ERPNext and verify migration audit report in `scripts/erpnext/migration-dryrun-report.json`

**Checkpoint**: User Story 7 complete — Database phone inconsistency is resolved.

---

## Phase 10: Polish & Cross-Cutting Concerns

**Purpose**: Documentation, full validation, and quality gate verification

- [X] T036 [P] Update ERPNext integration documentation in `docs/erpnext-marley-crm-workflow.md`
- [X] T037 Code cleanup, type verification, and schema validation across all modified files
- [X] T038 Run full verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — can start immediately
- **Foundational (Phase 2)**: Depends on Phase 1 completion — BLOCKS all user stories
- **User Stories (Phases 3–9)**: All depend on Foundational (Phase 2) completion
  - **US1 (P1 - MVP)**: Can start immediately after Foundational
  - **US2 (P1)**: Can start after Foundational; integrates with US1 ERPNext setup script
  - **US3 (P2)**: Independent phone normalization; can run parallel with US1/US2
  - **US4 (P2)**: Depends on US1 (doctor routing removal) and US3 (normalized phones)
  - **US5 (P3)**: Depends on US4 (n8n workflow refactor)
  - **US6 (P3)**: Depends on US4 (intake hash node in n8n) and US2 (patient custom field)
  - **US7 (P3)**: Standalone migration script; depends on US3 phone normalizer
- **Polish (Phase 10)**: Depends on all user stories being complete

### User Story Dependencies Graph

```
Phase 1: Setup
     │
     ▼
Phase 2: Foundational (T004-T008)
     ├──────────────────────┬──────────────────────┐
     ▼                      ▼                      ▼
Phase 3: US1 (Routing)  Phase 4: US2 (Workflow)  Phase 5: US3 (Phones)
     │                      │                      │
     └──────────────┬───────┘                      │
                    ▼                              ▼
              Phase 6: US4 (Marley Webhook) ◄──────┤
                    │                              │
          ┌─────────┴─────────┐                    ▼
          ▼                   ▼              Phase 9: US7 (Data Migration)
Phase 7: US5 (Leads)   Phase 8: US6 (Idempotency)
          │                   │                    │
          └─────────┬─────────┴────────────────────┘
                    ▼
           Phase 10: Polish & Quality Gate (T036-T038)
```

---

## Parallel Opportunities

- **Phase 1**: T002, T003 can be built concurrently
- **Phase 2**: T005, T006, T007 can be built concurrently while T004 is authored
- **Phase 3 & 4 & 5**: Once Phase 2 completes, US1 (ERPNext Assignment Rule), US2 (ERPNext Workflow), and US3 (Phone Normalizer) can proceed in parallel
- **Phase 7, 8, 9**: US5 (Lead lifecycle), US6 (Idempotency), and US7 (Phone Migration) can proceed in parallel

---

## Parallel Example: User Stories 1 & 3

```bash
# Launch US1 integration test and US3 test concurrently:
Task: "T009 [P] [US1] Create integration test verifying ERPNext round-robin assignment rule and notification dispatch in test/erpnext/assignment-rule-round-robin.test.ts"
Task: "T017 [P] [US3] Create integration test for dual-format phone candidate search in src/modules/patients/application/__tests__/resolve-patient-identity-phone-formats.test.ts"

# Launch implementation tasks concurrently:
Task: "T010 [US1] Implement Assignment Rule configuration logic in scripts/erpnext-finance/09-setup-marley-crm-assignment-and-workflow.js"
Task: "T018 [US3] Enhance findPatientByPhone in src/modules/patients/infrastructure/erpnext-patient.gateway.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL — blocks all stories)
3. Complete Phase 3: User Story 1 (Dynamic Doctor Routing & Notifications in ERPNext)
4. **STOP and VALIDATE**: Verify that creating an active Patient triggers round-robin assignment and email dispatch
5. Deploy/activate in ERPNext Desk

### Incremental Delivery

1. **Foundations**: Setup + Foundational ready
2. **Increment 1 (MVP)**: User Story 1 (ERPNext Assignment Rule & Notifications) → Test independently → Deploy
3. **Increment 2**: User Story 2 (ERPNext Patient Lifecycle Workflow) → Test state transitions → Deploy
4. **Increment 3**: User Story 3 & 4 (Phone Normalizer + Refactored Marley Webhook + Patient Medical Update) → Test re-assessment → Deploy
5. **Increment 4**: User Story 5 & 6 (Lead Lifecycle + Webhook Idempotency Hash Guard) → Test duplicate submissions → Deploy
6. **Increment 5**: User Story 7 (Legacy Phone Migration) → Run dry-run → Execute live migration
7. **Increment 6**: Phase 10 Polish & Verification Gate (`pnpm lint && pnpm type-check && pnpm test && pnpm build`)
