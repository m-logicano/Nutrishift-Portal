# Tasks: Patient Assessment System (049-patient-assessment-system)

**Input**: Design documents from `specs/049-patient-assessment-system/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`)  
**Prerequisites**: `plan.md`, `spec.md`, `data-model.md`, `contracts/`  
**Tests**: Co-located unit and integration tests included per project constitution (Fail Loud, Strict Types, Verification Gate).  
**Organization**: Grouped by User Story (US1–US5) to enable independent implementation, testing, and delivery.

---

## Format: `- [ ] [TaskID] [P?] [Story?] Description with file path`

- **[P]**: Parallelizable task (different files, no blocking dependencies).
- **[Story]**: User story identifier (`[US1]`, `[US2]`, `[US3]`, `[US4]`, `[US5]`).
- Every task includes an explicit, concrete file path.

---

## Phase 1: Setup & Configuration

**Purpose**: Centralized configuration, copy dictionaries, and declarative form registry.

- [X] T001 [P] Create assessment constants and status definitions in `src/config/assessments.ts` (defining `AssessmentStatus`: `'Submitted' | 'In_Review' | 'Approved' | 'Archived' | 'Conflict'`).
- [X] T002 [P] Create Arabic assessment UI copy and error messages in `src/copy/assessments.ar.ts`.
- [X] T003 [P] Create English assessment UI copy and error messages in `src/copy/assessments.en.ts`.
- [X] T004 [P] Create organization identity policy types and defaults (`single_phone_name_mismatch: 'flag_conflict'`) in `src/config/organization.ts`.
- [X] T005 [P] Implement declarative Form Config Registry interface in `src/config/forms/registry.ts`.
- [X] T006 Implement declarative form mapping for Primary Assessment survey in `src/config/forms/evu5SnvQzaus.config.ts`, retaining Code (`cak1eFkvnM6bHomhVbxaUF`), Phone (`uLGaRgaWL9N6MuwWLSoddE`), Name (`epUeujBqgnAPFFc3mQGyJk`), Age (`qg1B5gzqfYsoYd3uQFMup1`), Gender (`q_gender`), and marking Email, Job, Marital Status, and Work Nature as omitted.

---

## Phase 2: Foundational Prerequisites

**Purpose**: Core domain normalization and ERPNext gateway layers that block all user stories.

**⚠️ CRITICAL**: Must complete before user story action orchestration begins.

- [X] T007 [P] Create extended patient types and family role schemas (`'primary_account_holder' | 'spouse' | 'child' | 'parent' | 'other'`) in `src/modules/patients/domain/family.types.ts`.
- [X] T008 [P] Create identity resolution status and conflict types (`IdentityResolutionStatus`, `ConflictReason`) in `src/modules/patients/domain/identity-resolution.types.ts`.
- [X] T009 [P] Implement pure Arabic string normalization function (folding alef `[أإآٱ] → ا`, taa marbuta `ة → ه`, yaa `ى → ي`, stripping diacritics and honorifics) in `src/modules/patients/domain/arabic-name-normalizer.ts`.
- [X] T010 [P] Write unit tests for Arabic string normalization in `src/modules/patients/domain/arabic-name-normalizer.test.ts`.
- [X] T011 [P] Create 4-layer Patient Assessment DocType schemas (Layer 1 meta, Layer 2 vitals, Layer 3 6 section JSON schemas, Layer 4 raw body) in `src/modules/assessments/domain/assessment.types.ts`.
- [X] T012 Implement ERPNext Patient & Customer gateway (implementing `findByCode`, `findByNormalizedPhone`, `findFamilyMembersByCustomer`, and `createFamilyMemberPatient`) in `src/modules/patients/infrastructure/erpnext-patient.gateway.ts`.
- [X] T013 Implement ERPNext Patient Assessment gateway (handling 4-layer DocType persistence and status updates) in `src/modules/assessments/infrastructure/erpnext-assessment.gateway.ts`.

**Checkpoint**: Foundation ready — user story implementation can begin.

---

## Phase 3: User Story 1 - Webhook Ingestion & Idempotent Reception (Priority: P1) 🎯 MVP

**Goal**: External webhook endpoint `/api/webhooks/assessments` verifies signature, acquires Redis idempotency lock, and responds with HTTP 200 within <2000ms.

**Independent Test**: Post simulated webhook payload with `submissionId: "sub_test_001"` twice via cURL (see `quickstart.md` Scenario 1 & 3). First returns HTTP 200 with new assessment ID; second returns HTTP 200 acknowledging duplicate submission without writing duplicate records.

### Tests for User Story 1
- [X] T014 [P] [US1] Write contract test for webhook signature verification and idempotency rejection in `test/api/assessment-webhook-idempotency.test.ts`.

### Implementation for User Story 1
- [X] T015 [P] [US1] Create normalized incoming webhook payload schema in `src/modules/assessments/domain/webhook-payload.schema.ts`.
- [X] T016 [US1] Refactor `/api/webhooks/assessments/route.ts` to enforce dual-mode signature verification (HMAC `x-fillout-signature` via `crypto.timingSafeEqual` and URL query secret `?secret=...`).
- [X] T017 [US1] Enforce 24-hour Redis idempotency lock (`acquireIdempotencyLock("assessment-webhook:" + submissionId, 86400)`) in `src/app/api/webhooks/assessments/route.ts`.
- [X] T018 [US1] Add timing guard and structured error logging to guarantee response under 2000ms in `src/app/api/webhooks/assessments/route.ts`.

**Checkpoint**: User Story 1 is functional and verifiable independently via cURL.

---

## Phase 4: User Story 2 - Centralized 3-Tier Identity Resolution (Priority: P1) 🎯 MVP

**Goal**: Ingesting submissions automatically resolves patient identity via Tier 1 (Code) → Tier 2 (Phone + First-Name match against Customer family tree) → Tier 3 (Conflict Guard).

**Independent Test**: Execute resolution with: (1) valid code `PAT-00100` → `RESOLVED_EXACT_CODE`, (2) phone matching 1 patient with normalized name "احمد" → `RESOLVED_PHONE_AND_NAME`, (3) phone matching a family account with 2 children → `RESOLVED_FAMILY_MEMBER`.

### Tests for User Story 2
- [X] T019 [P] [US2] Write unit tests for 3-tier identity resolution hierarchy in `src/modules/patients/application/resolve-patient-identity.test.ts`.

### Implementation for User Story 2
- [X] T020 [US2] Implement core 3-tier resolver `resolvePatientIdentity` in `src/modules/patients/application/resolve-patient-identity.ts` implementing:
  - Tier 1: Patient code lookup via `findByCode`.
  - Tier 2: Phone lookup via `findByNormalizedPhone`, Arabic normalization, and family member matching via `findFamilyMembersByCustomer`.
  - Tier 3: Conflict classification (`UNREGISTERED_PATIENT`, `SINGLE_PHONE_NAME_MISMATCH`, `MULTI_PATIENT_NO_NAME_MATCH`).
- [X] T021 [US2] Add Age & Gender discrepancy cross-checks (flagging warnings if form age differs by >3 years from patient DOB) in `src/modules/patients/application/resolve-patient-identity.ts`.
- [X] T022 [US2] Integrate `resolvePatientIdentity` into `src/actions/public-booking.ts`, replacing legacy ad-hoc phone searches with the centralized resolver.

**Checkpoint**: User Story 2 is functional and covered by unit tests.

---

## Phase 5: User Story 3 - Unregistered / Tier 2 Submission Queuing (Priority: P1)

**Goal**: Submissions from unregistered visitors (Decision B) are queued as `status: 'Conflict'` with `patient: null`, preventing duplicate/phantom patient records.

**Independent Test**: Post webhook payload with unknown phone `01099999999` and no code (see `quickstart.md` Scenario 2). Verify assessment is stored with `status: 'Conflict'`, `patient: null`, and conflict reason `UNREGISTERED_PATIENT`, without creating a new patient record in ERPNext.

### Tests for User Story 3
- [X] T023 [P] [US3] Write integration test for unregistered submission queuing in `test/modules/assessments/unregistered-queuing.test.ts`.

### Implementation for User Story 3
- [X] T024 [US3] Implement assessment ingestion orchestrator `ingestAssessmentAction` in `src/modules/assessments/application/ingest-assessment.action.ts` enforcing Decision B:
  - If identity resolution returns `IDENTITY_CONFLICT` with `UNREGISTERED_PATIENT`, persist assessment with `status = 'Conflict'`, `patient = null`, and `identity_conflict_details = { reason: 'UNREGISTERED_PATIENT' }`.
  - Do NOT call patient provisioning for unregistered submissions.
- [X] T025 [US3] Connect `/api/webhooks/assessments/route.ts` to `ingestAssessmentAction`, returning HTTP 200 with `{ status: "Conflict", conflictReason: "UNREGISTERED_PATIENT" }`.
- [X] T026 [US3] Update `getAssessmentAuditListAction` in `src/actions/online-care.ts` to support filtering by `status = 'Conflict'`.

**Checkpoint**: Unregistered submissions are safely held in conflict queue without polluting patient records.

---

## Phase 6: User Story 4 - 6-Section JSON DocType & Dynamic Vitals Extraction (Priority: P2)

**Goal**: Ingested assessments extract quantitative vitals (Height, Weight, BMI) via declarative config into ERPNext `Vital Signs`, and store 6 discrete section JSON fields.

**Independent Test**: Submit payload with weight 82kg and height 174cm. Verify ERPNext `Vital Signs` document created with height=174, weight=82, bmi=27.1, and all 6 section JSON fields populated with valid JSON matching form steps.

### Tests for User Story 4
- [X] T027 [P] [US4] Write unit tests for config-driven vitals extraction in `src/modules/assessments/domain/vitals-extractor.test.ts`.
- [X] T028 [P] [US4] Write unit tests for Fillout payload to 6-section transformation in `src/modules/assessments/infrastructure/adapters/fillout.adapter.test.ts`.

### Implementation for User Story 4
- [X] T029 [US4] Implement config-driven vitals extractor `extractVitalsFromPayload` in `src/modules/assessments/domain/vitals-extractor.ts`, computing BMI with constraints (height 50–250cm, weight 20–350kg).
- [X] T030 [US4] Implement clinical alert flags extractor (`hasChronicDiseases`, `hasMedications`, `hasAllergies`, `isPregnantOrLactating`) in `src/modules/assessments/domain/vitals-extractor.ts`.
- [X] T031 [US4] Implement `FilloutAdapter` in `src/modules/assessments/infrastructure/adapters/fillout.adapter.ts` transforming incoming questions into the 6 discrete section JSON objects (`personalHistory`, `familyHistory`, `medicalHistory`, `foodPreferences`, `dietaryHabits`, `obesityActivity`) per `evu5SnvQzaus.config.ts`.
- [X] T032 [US4] Update `erpnext-assessment.gateway.ts` to create standard ERPNext `Vital Signs` record via `recordPatientVitalSigns()` whenever `patient` is resolved and valid vitals are extracted.

**Checkpoint**: Vitals auto-sync and 6-section JSON modular persistence are fully operational.

---

## Phase 7: User Story 5 - Conflict Resolution & Family Tree Management (Priority: P2)

**Goal**: Staff can review conflicted assessments in `/admin/online-care/assessments`, resolve them via `ConflictResolutionDialog` (4 actions), view modular 6-section cards in `AssessmentPreviewDrawer`, and manage family trees on patient profile.

**Independent Test**: Open an assessment flagged with `status: 'Conflict'`. Select "Create as Family Member under Customer C-001". Verify new Patient is created with `custom_family_role = 'child'` and `custom_primary_patient = 'PAT-00100'`, and assessment transitions to `Submitted`.

### Implementation for User Story 5
- [X] T033 [P] [US5] Implement Server Action `resolveAssessmentConflictAction` in `src/modules/assessments/application/resolve-conflict.action.ts` handling:
  - `link_existing_patient`: Links assessment to chosen patient ID.
  - `create_family_member`: Provisions new Patient under customer and links assessment.
  - `create_new_patient`: Provisions new Customer + Patient and links assessment.
  - `correct_phone_and_retry`: Updates phone and re-runs `resolvePatientIdentity`.
- [X] T034 [P] [US5] Create 6 modular section viewer components in `src/components/admin/assessments/sections/`:
  - `PersonalHistorySection.tsx` (displaying code, phone, name, age, gender).
  - `FamilyHistorySection.tsx` (family chronic diseases and weight trend).
  - `MedicalHistorySection.tsx` (medications, herbs, allergies, surgeries, smoking, chronic diseases).
  - `FoodPreferencesSection.tsx` (food dislikes and carb preferences).
  - `DietaryHabitsSection.tsx` (water, soda, sweets, meals, tea/coffee).
  - `ObesityActivitySection.tsx` (weight history, diet experiences, physical activity).
- [X] T035 [P] [US5] Create clinical indicators badge bar `AssessmentClinicalAlerts.tsx` in `src/components/admin/assessments/AssessmentClinicalAlerts.tsx` displaying BMI, chronic disease tags, and allergy warnings.
- [X] T036 [US5] Create `ConflictResolutionDialog.tsx` in `src/components/admin/assessments/ConflictResolutionDialog.tsx` offering the 4 resolution actions with candidate patient suggestions.
- [X] T037 [US5] Refactor `AssessmentAuditView.tsx` in `src/components/admin/online-care/AssessmentAuditView.tsx` to add "النزاعات والتعارضات" tab with badge counter and action trigger to open `ConflictResolutionDialog`.
- [X] T038 [US5] Refactor `AssessmentPreviewDrawer.tsx` in `src/components/admin/online-care/AssessmentPreviewDrawer.tsx` to render the 6 modular section components and clinical alerts instead of raw JSON.
- [X] T039 [P] [US5] Create `FamilyMembersCard.tsx` in `src/components/admin/patients/FamilyMembersCard.tsx` displaying family members under a shared Customer account on the patient profile.

**Checkpoint**: End-to-end conflict resolution and rich clinical section viewing are fully operational.

---

## Phase 8: User Story 6 - Admin Reception Family Account Toggle & Direct Child Linking (Priority: P2)

**Goal**: Receptionists booking appointments can register a walk-in dependent (child, spouse, parent) by toggling `[x] تابع لحساب عائلي موجود؟` and selecting the primary account, creating the patient directly under the existing Customer billing account without generating duplicate Customer records.

**Independent Test**:
1. Run automated unit test: `test/actions/create-walk-in-family-patient.test.ts`.
2. Open `QuickPatientCreateDialog`, enter child details (name: "يوسف أحمد", age: 8, gender: Male), toggle `[x] تابع لحساب عائلي موجود؟`.
3. Search primary phone `01012345678` -> select Mother "سارة أحمد" (`PAT-00100`, `CUST-0020`), role `Child`.
4. Click Register -> verify Patient `PAT-00101` is created with `customer = 'CUST-0020'`, `custom_family_role = 'Child'`, `custom_primary_patient = 'PAT-00100'`, and zero new Customer records created in ERPNext.

### Tests for User Story 6
- [X] T045 [P] [US6] Create unit test in `test/actions/create-walk-in-family-patient.test.ts` testing `createWalkInPatientAction` with `isFamilyMember: true`, asserting that `customer: primaryCustomerId`, `custom_family_role: 'Child'`, and `custom_primary_patient: 'PAT-00100'` are passed to ERPNext and that Customer creation is bypassed.

### Implementation for User Story 6
- [X] T046 [P] [US6] Augment `CreateWalkInPatientInputSchema` in `src/lib/erpnext/types.ts` with `isFamilyMember: z.boolean().default(false)`, `primaryCustomerId: z.string().optional().nullable()`, `primaryPatientId: z.string().optional().nullable()`, and `familyRole: z.enum(['Primary Account Holder', 'Spouse', 'Child', 'Parent', 'Other']).optional().default('Child')`.
- [X] T047 [US6] Update `createWalkInPatientAction` in `src/actions/admin.ts` to validate family account fields and pass `customer: validated.primaryCustomerId`, `custom_family_role: validated.familyRole`, and `custom_primary_patient: validated.primaryPatientId` into `syncMemberWithERPNext`.
- [X] T048 [US6] Update `syncMemberWithERPNext` in `src/lib/erpnext/services.ts` to accept optional `customer?: string`, `custom_family_role?: string`, `custom_primary_patient?: string`, bypassing customer creation and directly linking the new `Patient` to the provided `customer` ID.
- [X] T049 [P] [US6] Implement `searchFamilyAccountsAction` in `src/actions/admin.ts` searching primary patient accounts with their linked `customerId`, name, phone, and current family members count.
- [X] T050 [US6] Add progressive disclosure toggle `[ ] تابع لحساب عائلي موجود؟ (Part of an existing family account?)` with debounced primary account lookup combobox and family role selector in `src/components/admin/QuickPatientCreateDialog.tsx`.
- [X] T051 [US6] Support the family account toggle and linkage in `src/components/admin/QuickAppointmentDialog.tsx` when creating a new patient during quick appointment booking.

**Checkpoint**: Receptionist can seamlessly register family members under existing customer billing accounts with zero duplicate customer pollution.

---

## Phase 9: Polish & Verification Gate

**Purpose**: Verification gate, cleanup, and documentation.

- [X] T040 [P] Clean up legacy/deprecated functions in `src/lib/erpnext/assessments.ts` ensuring all callers use the new modular gateways.
- [X] T041 [P] Ensure MariaDB datetime strings are strictly formatted as `YYYY-MM-DD HH:mm:ss` in Cairo timezone across all new gateways.
- [X] T042 Run automated test suite: `pnpm test src/modules/patients src/modules/assessments`.
- [X] T043 Execute full verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`.
- [X] T044 Execute end-to-end validation scenarios from `specs/049-patient-assessment-system/quickstart.md`.
- [X] T052 Execute US6 unit test suite: `pnpm test test/actions/create-walk-in-family-patient.test.ts`.
- [X] T053 Verify all 9 quickstart scenarios in `specs/049-patient-assessment-system/quickstart.md` pass end-to-end.
- [X] T054 Execute complete repository verification gate: `pnpm lint && node --max-old-space-size=8192 ./node_modules/typescript/bin/tsc --noEmit && pnpm test && pnpm build`.

---

## Dependencies & Execution Order

```mermaid
flowchart TD
    Setup["Phase 1: Setup (T001-T006)"] --> Foundational["Phase 2: Foundational (T007-T013)"]
    Foundational --> US1["Phase 3: US1 - Webhook Ingestion (T014-T018)"]
    Foundational --> US2["Phase 4: US2 - 3-Tier Identity Resolution (T019-T022)"]
    US1 --> US3["Phase 5: US3 - Unregistered Queuing (T023-T026)"]
    US2 --> US3
    US3 --> US4["Phase 6: US4 - 6-Section DocType & Vitals (T027-T032)"]
    US4 --> US5["Phase 7: US5 - Conflict UI & Family Tree (T033-T039)"]
    US5 --> US6["Phase 8: US6 - Admin Reception Family Toggle (T045-T051)"]
    US6 --> Polish["Phase 9: Polish & Gate (T052-T054)"]
```

### Parallel Opportunities

- **Phase 1 (Setup)**: Tasks T001, T002, T003, T004, T005 can all execute in parallel.
- **Phase 2 (Foundational)**: Tasks T007, T008, T009, T010, T011 can execute in parallel.
- **Phase 6 (US4)**: T027 and T028 (unit tests) can execute in parallel.
- **Phase 7 (US5)**: T033, T034 (all 6 sections), T035, T039 can execute in parallel.
- **Phase 8 (US6)**: `T045` (unit test), `T046` (schema augmentation), and `T049` (search action) can proceed in parallel.
- **Phase 8 (US6 UI)**: `T050` (`QuickPatientCreateDialog`) and `T051` (`QuickAppointmentDialog`) can integrate the family toggle once `T047` and `T048` are in place.

---

## Implementation Strategy: MVP First

1. **Step 1: Setup & Foundation (T001–T013)** → Foundation ready.
2. **Step 2: MVP Delivery (US1 + US2 + US3: T014–T026)** → Secure webhook ingestion, 3-tier identity resolution, and unregistered submission queuing (Decision B) fully working and testable via cURL.
3. **Step 3: Clinical Richness (US4: T027–T032)** → 6 section JSON fields and dynamic vitals auto-sync.
4. **Step 4: Operational UI & Family Tree (US5: T033–T039)** → Conflict resolution dialog and modular section viewers.
5. **Step 5: Admin Reception Family Account Toggle (US6: T045–T051)** → Reception desk family member walk-in registration with zero duplicate Customer creation.
6. **Step 6: Final Verification Gate (T052–T054)** → Zero errors on `pnpm lint && node --max-old-space-size=8192 ./node_modules/typescript/bin/tsc --noEmit && pnpm test && pnpm build`.
