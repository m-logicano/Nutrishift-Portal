# Tasks: Doctor Accruals & Commission Calculation Engine

**Input**: Design documents from `/specs/007-doctor-accruals-commission/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`  

---

## Phase 1: Setup & Foundational (Domain Types & Ports)

**Purpose**: Core types, schemas, and pure domain math infrastructure.

- [X] T001 [P] Create `src/modules/admin/domain/accruals/accrual-types.ts` with Zod schemas for `CommissionRule`, `AccrualLineItem`, `PractitionerAccrualSummary`, `AccrualsOverviewMetrics`, and `SettleAccrualsInput`.
- [X] T002 [P] Create `src/modules/admin/domain/accruals/commission-rules.ts` defining rule resolution logic (item overrides taking precedence over doctor defaults).
- [X] T003 Create `src/modules/admin/domain/accruals/accrual-calculator.ts` with pure functions `calculateItemSplit` and `aggregateAccruals`.
- [X] T004 [P] Create TDD unit tests in `test/accruals-calculator.test.ts` covering percentage splits, fixed fees, item overrides, zero amounts, and refund netting. Run tests and ensure they pass.

**Checkpoint**: Pure domain calculation engine is 100% verified and green.

---

## Phase 2: Infrastructure Adapters & Server Actions (User Story 1 - P1)

**Purpose**: Connect domain with Redis/ERPNext and provide type-safe Server Actions.

- [X] T005 [P] Create `src/modules/admin/infrastructure/accruals/commission-rules.repo.ts` implementing `ICommissionRuleRepository` via Redis and `nutrishift_clinic_defaults` Note DocType.
- [X] T006 [P] Create `src/modules/admin/infrastructure/accruals/erpnext-accruals.gateway.ts` implementing `IAccrualsFinancialGateway` to query realized payments/invoices and post supplier payments.
- [X] T007 Create `src/modules/admin/financial-accruals.ts` coordinating rule loading, transaction querying, and accrual calculations.
- [X] T008 Create `src/actions/financial-accruals.ts` exposing `getAccrualsLedgerAction`, `getPractitionerCommissionRulesAction`, `savePractitionerCommissionRulesAction`, and `settlePractitionerAccrualsAction`.
- [X] T009 Add dictionary keys in `src/lib/i18n/dictionaries.ts` for doctor accruals, commission rates, settlements, and audit labels.

**Checkpoint**: Backend adapters and Server Actions are functional and typed.

---

## Phase 3: Interactive Accruals Ledger View (User Story 2 - P1)

**Purpose**: Build executive KPI summary, practitioner breakdown table, and granular transaction audit ledger in `/admin/financial/accruals`.

- [X] T010 [P] Create `src/components/admin/financial/AccrualsOverviewCards.tsx` rendering the 4 KPI cards.
- [X] T011 [P] Create `src/components/admin/financial/PractitionerAccrualsTable.tsx` rendering doctor-by-doctor summary balances and settle trigger buttons.
- [X] T012 [P] Create `src/components/admin/financial/AccrualsAuditTable.tsx` rendering line-item transaction splits with refund highlighting.
- [X] T013 Update `src/components/admin/financial/views/AccrualsLedgerView.tsx` to integrate the overview cards, filters, practitioner table, and audit ledger.
- [X] T014 Update `src/app/admin/financial/accruals/page.tsx` to fetch initial data on the server with Next.js Suspense streaming.

**Checkpoint**: Accruals Ledger view displays real calculations and live transaction data with full responsiveness.

---

## Phase 4: Batch Settlement & ERPNext Payout (User Story 3 - P2)

**Purpose**: Allow finance staff to confirm doctor balances and post Supplier Payment Entries to ERPNext.

- [X] T015 Create `src/components/admin/financial/SettleAccrualsDialog.tsx` with payout confirmation, bank/cash account selection, and idempotency handling.
- [X] T016 Connect `SettleAccrualsDialog` inside `AccrualsLedgerView.tsx` and verify live settlement workflow against ERPNext.

**Checkpoint**: Settlement generates formal payment entries and resets pending doctor balances.

---

## Phase 5: Commission Settings Management & Polish (User Story 4 - P2)

**Purpose**: Allow administrators to configure doctor commission rates in Clinic Settings.

- [X] T017 Create `src/components/admin/settings/PractitionerCommissionPanel.tsx` supporting scheme selection (percentage vs. fixed fee) and item overrides.
- [X] T018 Integrate `PractitionerCommissionPanel` into clinic settings page (`src/app/admin/settings/page.tsx` or settings manager).
- [X] T019 Run full verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`.
