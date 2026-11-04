---
description: "Task list for feature 009-dynamic-financial-invoicing"
---

# Tasks: Dynamic Financial Accounting & Zero Hardcoding

**Input**: Design documents from `specs/009-dynamic-financial-invoicing/`  
**Prerequisites**: `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/invoicing-contracts.ts`, `quickstart.md`  

---

## Phase 1: Setup (Configuration & Domain Types)

**Purpose**: Centralize configuration and establish domain schemas with zero hardcoded values.

- [x] T001 Create centralized ERPNext company configuration in `src/config/erpnext.ts` reading `process.env.ERPNEXT_DEFAULT_COMPANY` with clinic default fallback.
- [x] T002 [P] Create dynamic company accounting profile types and Zod schemas in `src/modules/billing/domain/accounting.types.ts`.
- [x] T003 [P] Add unit test suite skeleton for dynamic accounting in `src/modules/billing/__tests__/company-accounting.test.ts`.

---

## Phase 2: Foundational (Company Accounting Gateway & Account Resolution)

**Purpose**: Core infrastructure that resolves live company accounting metadata and payment accounts from ERPNext, cached in Redis.

- [x] T004 Implement `CompanyAccountingGateway` in `src/modules/billing/infrastructure/company-accounting.gateway.ts` fetching live ERPNext `Company` details (`name`, `abbr`, `default_currency`, `default_cost_center`, `default_income_account`, `default_receivable_account`, `default_cash_account`) with 1-hour Redis caching.
- [x] T005 [P] Implement `resolvePaymentModeAccount` in `src/modules/billing/infrastructure/company-accounting.gateway.ts` to dynamically resolve asset accounts via ERPNext's `Mode of Payment Account` table.
- [x] T006 Refactor `src/modules/billing/service.ts` to eliminate `const companySuffix = ' - NS'` and dynamically resolve income accounts via `CompanyAccountingGateway`.
- [x] T007 Run unit tests in `src/modules/billing/__tests__/company-accounting.test.ts` to verify zero hardcoded strings and correct fallback behavior.

---

## Phase 3: User Story 1 - Dynamic Company Integration in Bookings (Priority: P1)

**Goal**: Ensure all appointment bookings tag the document with the active dynamic company from day one.

**Independent Test**: Book an appointment through `bookAppointment` and assert the ERPNext `Patient Appointment` document has `company: 'Nutrishift'` (not `Nutrishift (Demo)`).

- [x] T008 [US1] Update `bookAppointment` in `src/modules/appointments/application/book-appointment.action.ts` to dynamically fetch the active `companyProfile` and pass `company` to the `Patient Appointment` payload.
- [x] T009 [US1] Update `receptionBookAppointmentAction` in `src/actions/admin.ts` to pass the dynamic company when persisting initial appointment snapshots.

---

## Phase 4: User Story 2 - Proper Invoice & Payment Collection (Priority: P1) 🎯 MVP

**Goal**: Automatically issue a valid submitted `Sales Invoice` and linked `Payment Entry` upon payment collection without validation failures.

**Independent Test**: Run `collectAppointmentPaymentAction` for a test appointment with 100 EGP Cash, verifying HTTP 200, valid `ACC-SINV-YYYY-XXXXX`, and linked `ACC-PAY-YYYY-XXXXX`.

- [x] T010 [US2] Update `collectAppointmentPaymentAction` in `src/actions/admin.ts` to retrieve dynamic `companyProfile` and pass `company`, `cost_center`, and dynamic `income_account` when creating `Sales Invoice`.
- [x] T011 [US2] Update `collectAppointmentPaymentAction` in `src/actions/admin.ts` to pass `company`, dynamic `paid_to` account, and `target_exchange_rate: 1.0` when creating `Payment Entry`.
- [x] T012 [US2] Update `collectAppointmentPaymentAction` in `src/actions/admin.ts` to update `ref_sales_invoice` and `invoiced = 1` on the `Patient Appointment` doc in ERPNext.
- [x] T013 [US2] Remove silent `try...catch` swallowing in `src/actions/admin.ts` (lines 1056 and 160) and implement loud, typed error returns per Rule §1 (Fail Loud).

---

## Phase 5: User Story 3 - Clean Ledger Isolation & Retroactive Backfill (Priority: P2)

**Goal**: Exclude ERPNext demo data from the ledger and provide retroactive invoicing for existing appointments.

**Independent Test**: Load `/admin/financial/invoices` and verify that only `Nutrishift` company invoices appear, with zero demo records.

- [x] T014 [US3] Add `['company', '=', companyProfile.companyName]` filter to `getSalesInvoicesList` and `getFinancialOverview` in `src/modules/admin/financial.ts`.
- [x] T015 [US3] Add `['company', '=', companyProfile.companyName]` filter to `getPaymentEntriesList` in `src/modules/admin/financial-payments.ts`.
- [x] T016 [US3] Add `['company', '=', companyProfile.companyName]` filter to `ErpnextAccrualsGateway` in `src/modules/admin/infrastructure/accruals/erpnext-accruals.gateway.ts`.
- [x] T017 [US3] Implement `invoiceUnbilledAppointmentAction(appointmentId)` in `src/actions/financial.ts` to generate invoices retroactively for past unbilled appointments.

---

## Phase 6: Polish, Verification & Quality Gate

**Purpose**: End-to-end verification and compliance check.

- [x] T018 Execute runnable validation scenarios in `specs/009-dynamic-financial-invoicing/quickstart.md`.
- [x] T019 Run project verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`.
