# Tasks: Comprehensive Egyptian Medical Insurance Companies and TPAs Expansion (Feature 041)

**Input**: Design documents from `/specs/041-egypt-insurance-providers/`  
**Prerequisites**: `plan.md` (required), `spec.md` (required), `research.md`, `data-model.md`, `contracts/`  
**Tests**: Automated tests in `test/insurance-payors.test.ts` to verify payors, plans, and intake workflows.  
**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`
- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (`[US1]`, `[US2]`, `[US3]`, `[US4]`)
- Exact file paths are specified in all descriptions

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Test suite setup and interface contracts verification

- [x] T001 Setup test suite file and test fixtures in `test/insurance-payors.test.ts`
- [x] T002 [P] Verify TypeScript interface contract definitions in `specs/041-egypt-insurance-providers/contracts/insurance-payors.contract.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core data structure enhancements in `system-insurances.ts` required before adding payors

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [x] T003 Update type definitions for `InsurancePayorDefinition` and `InsurancePlanDefinition` in `src/lib/insurance/system-insurances.ts` to include optional metadata (`hotline?: string`, `code?: string`, `notes?: string`) and allow `type: 'Insurance' | 'TPA' | 'Syndicate' | 'Corporate' | 'Government'`
- [x] T004 [P] Implement resilient case-insensitive and whitespace-tolerant lookups in `getPlansForPayor(payorName)` in `src/lib/insurance/system-insurances.ts`

**Checkpoint**: Foundation ready - payor catalog additions can now proceed

---

## Phase 3: User Story 1 - Fast Patient Intake with GlobeMed, Unicare, and MedRight (Priority: P1) 🎯 MVP

**Goal**: Enable receptionists to select GlobeMed Egypt, Unicare Egypt, or MedRight for Medical Claims and pick their verified tiered networks (Tier 1-4, Network A+/A/B/C, Elite/Premium/Classic/Regular/Basic) during patient intake.

**Independent Test**: Mount `QuickPatientCreateDialog` or run `test/insurance-payors.test.ts`, select GlobeMed, Unicare, or MedRight, and verify their respective tiered plans load and submit without errors.

### Tests for User Story 1
- [x] T005 [P] [US1] Add unit tests for GlobeMed, Unicare, and MedRight payor and plan retrieval in `test/insurance-payors.test.ts`

### Implementation for User Story 1
- [x] T006 [US1] Add payor definition for `جلوب ميد مصر (GlobeMed Egypt)` (`id: 'GLOBEMED'`, `type: 'TPA'`, `code: 'TPA-GLOBEMED'`, `hotline: '19575'`, 5 plans: `Tier 1 / 001 (VIP)`, `Tier 2 / 002 (Gold)`, `Tier 3 / 003 (Silver)`, `Tier 4 / 004 (Standard)`, `Executive Plan`) in `src/lib/insurance/system-insurances.ts`
- [x] T007 [US1] Add payor definition for `يوني كير مصر (Unicare Egypt)` (`id: 'UNICARE'`, `type: 'TPA'`, `code: 'TPA-UNICARE'`, `hotline: '19389'`, 5 plans: `Network A+ (VIP / Elite)`, `Network A (Gold)`, `Network B (Silver)`, `Network C (Standard)`, `Corporate Customized`) in `src/lib/insurance/system-insurances.ts`
- [x] T008 [US1] Add payor definition for `ميدرايت لإدارة الخدمات الطبية (MedRight for Medical Claims)` (`id: 'MEDRIGHT'`, `type: 'TPA'`, `code: 'TPA-MEDRIGHT'`, `hotline: '19897'`, 5 plans: `Elite Network (VIP)`, `Premium Network (Gold)`, `Classic Network (Silver)`, `Regular Network (Standard)`, `Basic Network (Basic)`) in `src/lib/insurance/system-insurances.ts`
- [x] T009 [US1] Verify payor select dropdown and dynamic plan options rendering in `src/components/admin/QuickPatientCreateDialog.tsx`
- [x] T010 [US1] Run intake dialog regression tests in `test/quick-patient-intake-fresh.test.ts` and `test/quick-patient-modal-ui-layout.test.ts`

**Checkpoint**: User Story 1 complete — receptionists can register patients with GlobeMed, Unicare, and MedRight

---

## Phase 4: User Story 2 - Comprehensive Coverage of Major Egyptian Insurers & TPAs (Priority: P1)

**Goal**: Complete the Egyptian market coverage by adding remaining TPAs (Care Plus, Inaya, Medmark), direct insurers (Mohandes, Delta, Royal, Suez Canal, Watania), government scheme (UHIA), and professional syndicates (Pharmacists, Commercial Professions, Lawyers).

**Independent Test**: Verify `SYSTEM_INSURANCE_PAYORS.length >= 25` and query all new payors by Arabic or English names in `test/insurance-payors.test.ts`.

### Tests for User Story 2
- [x] T011 [P] [US2] Add unit tests for full catalog expansion (25+ payors, all tiers) in `test/insurance-payors.test.ts`

### Implementation for User Story 2
- [x] T012 [US2] Add TPA definitions for `كير بلس مصر (Care Plus Egypt)` (`CAREPLUS`, hotline `17144`), `عناية مصر (Inaya Egypt)` (`INAYA`, hotline `19659`), and `ميدمارك للرعاية الطبية (Medmark TPA)` (`MEDMARK`, hotline `19274`) in `src/lib/insurance/system-insurances.ts`
- [x] T013 [US2] Add direct insurer definitions for `المهندس للتأمين (Mohandes Insurance)` (`MOHANDES`, hotline `19163`), `الدلتا للتأمين (Delta Insurance)` (`DELTA_INS`, hotline `19747`), `رويال للتأمين (Royal Insurance Egypt)` (`ROYAL_INS`, hotline `16424`), `قناة السويس للتأمين (Suez Canal Insurance)` (`SUEZ_CANAL_INS`, hotline `16292`), and `الشركة الوطنية للتأمين (Watania Insurance)` (`WATANIA_INS`, hotline `16565`) in `src/lib/insurance/system-insurances.ts`
- [x] T014 [US2] Add government universal health scheme definition for `الهيئة العامة للتأمين الصحي الشامل (UHIA)` (`UHIA`, code `GOV-UHIA`, hotline `15344`, 2 plans) in `src/lib/insurance/system-insurances.ts`
- [x] T015 [US2] Add syndicate definitions for `نقابة الصيادلة (Pharmacists Syndicate)` (`SYNDICATE_PHARMACISTS`), `نقابة التجاريين (Commercial Professions Syndicate)` (`SYNDICATE_COMMERCIAL`), and `نقابة المحامين (Lawyers Syndicate)` (`SYNDICATE_LAWYERS`) in `src/lib/insurance/system-insurances.ts`
- [x] T016 [US2] Verify `getInsurancePayorNames()` returns all 27 payors cleanly in `src/lib/insurance/system-insurances.ts`

**Checkpoint**: User Stories 1 & 2 complete — full Egyptian market payors catalog active

---

## Phase 5: User Story 3 - Financial Billing & Ledger Compatibility (Priority: P2)

**Goal**: Ensure billing calculations, financial payment control, and the insurance ledger properly record, group, and calculate transactions under the newly expanded payors.

**Independent Test**: Verify payment status resolution ('Insurance' vs 'Paid'), copay computation, and company name retention in billing tests.

### Tests for User Story 3
- [x] T017 [P] [US3] Add unit tests for insurance financial calculations and copay handling with expanded payors in `test/insurance-payors.test.ts`

### Implementation for User Story 3
- [x] T018 [US3] Verify `FinancialPaymentControl.tsx` correctly displays and selects all expanded payors and preserves `insuranceCompany` and `insurancePolicyNo` in `src/components/admin/FinancialPaymentControl.tsx`
- [x] T019 [US3] Verify `financial-calculator.ts` handles copay amount and payment status resolution for new payors in `src/modules/billing/financial-calculator.ts`
- [x] T020 [US3] Verify Insurance Ledger grouping and filtering by new payor names in `src/components/admin/financial/views/InsuranceLedgerView.tsx`

**Checkpoint**: User Stories 1, 2, and 3 functional and integrated with billing

---

## Phase 6: User Story 4 - ERPNext Seamless Sync Non-Destructive Extension (Priority: P2)

**Goal**: Guarantee `ensurePatientInsurancePolicy` and `ensurePayorExists` create and link policies in ERPNext for any of the new payors without error.

**Independent Test**: Call `ensurePatientInsurancePolicy` with new payor names and verify safe handling and mock responses.

### Tests for User Story 4
- [x] T021 [P] [US4] Add integration test for ERPNext payor creation and policy linking with newly added payors in `test/insurance-payors.test.ts`

### Implementation for User Story 4
- [x] T022 [US4] Verify payor resolution in `src/lib/erpnext/insurance.ts` safely encodes and handles expanded payor names with special characters and Arabic script
- [x] T023 [US4] Verify server action `getInsurancePayorsAction` in `src/actions/admin.ts` returns the complete expanded payor list

**Checkpoint**: End-to-end ERPNext policy synchronization verified for all payors

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Validation, regression checks, and verification gate

- [x] T024 [P] Run quickstart test scenarios per `specs/041-egypt-insurance-providers/quickstart.md`
- [x] T025 Run full verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`

---

## Dependencies & Execution Order

### Phase Dependencies
- **Setup (Phase 1)**: Can start immediately
- **Foundational (Phase 2)**: Depends on Phase 1 — BLOCKS all user stories
- **User Story 1 (Phase 3)**: Depends on Phase 2 (MVP)
- **User Story 2 (Phase 4)**: Depends on Phase 2 & Phase 3 (extends catalog)
- **User Story 3 (Phase 5)**: Depends on Phase 3 & Phase 4 (uses catalog in billing)
- **User Story 4 (Phase 6)**: Depends on Phase 3 & Phase 4 (uses catalog in ERPNext sync)
- **Polish (Phase 7)**: Depends on all user stories complete

### Parallel Opportunities
- `T001` and `T002` can execute in parallel
- `T005` (US1 test), `T011` (US2 test), `T017` (US3 test), and `T021` (US4 test) can be drafted in parallel
- Payor additions across stories build incrementally within `src/lib/insurance/system-insurances.ts`

---

## Implementation Strategy

### MVP First (User Story 1 Only)
1. Complete Phase 1: Setup (`T001`, `T002`)
2. Complete Phase 2: Foundational (`T003`, `T004`)
3. Complete Phase 3: User Story 1 (`T005`–`T010`)
4. **Validate MVP**: Test GlobeMed, Unicare, and MedRight in `QuickPatientCreateDialog` and unit tests

### Incremental Delivery
1. Add User Story 2 (`T011`–`T016`) → Complete 27 payors coverage
2. Add User Story 3 (`T017`–`T020`) → Verify financial billing and ledger
3. Add User Story 4 (`T021`–`T023`) → Verify ERPNext synchronization
4. Run Final Polish (`T024`, `T025`) → Full verification gate passing 100%
