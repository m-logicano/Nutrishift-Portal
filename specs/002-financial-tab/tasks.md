# Tasks: Clinic Financial Hub & Cashier Desk (`/admin/financial`)

**Input**: Design documents from `specs/002-financial-tab/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/financial-actions.contract.md`, `quickstart.md`)  
**Prerequisites**: `plan.md`, `spec.md`, `data-model.md`, `contracts/`  
**Tests**: Automated tests included in `test/admin-financial.test.ts` (Vitest)  
**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Localization strings and sidebar navigation initialization for `/admin/financial`.

- [X] T001 Add financial hub localization dictionaries (Arabic and English) to `src/lib/i18n/dictionaries.ts` (section titles, metrics labels, payment modes, receipt terms, shift closeout labels)
- [X] T002 [P] Register the new `/admin/financial` navigation link in `src/components/admin/AdminSidebar.tsx` under group `daily-ops` with a `Receipt` icon and emerald accent
- [X] T003 [P] Register the `/admin/financial` navigation link in `src/components/admin/MobileNavDrawer.tsx` to ensure mobile drawer navigation parity

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core types, Zod schemas, backend data access layer, and test harness.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T004 Create financial domain types and Zod schemas (`FinancialOverviewMetrics`, `SalesInvoiceRecordSchema`, `PaymentEntryRecordSchema`, `RecordPaymentInputSchema`, `ShiftCloseoutSummary`, `ReceiptData`) in `src/modules/admin/financial-types.ts`
- [X] T005 Implement core ERPNext data fetchers and query builders for `Sales Invoice` and `Payment Entry` in `src/modules/admin/financial.ts` with error handling and fallback data
- [X] T006 Setup unit and integration test harness in `test/admin-financial.test.ts` covering calculation utilities, schemas, and mocking ERPNext and Redis clients

**Checkpoint**: Foundation ready — user story implementation can now begin.

---

## Phase 3: User Story 1 - Clinic Financial Overview & Revenue Analytics (Priority: P1) 🎯 MVP

**Goal**: Executive financial dashboard at `/admin/financial` with real-time KPI metrics cards (Today's collections, Unpaid invoices, MTD revenue, Credit Notes) and a searchable, filterable Sales Invoices table.

**Independent Test**: Navigate to `/admin/financial` as an authenticated staff user; assert KPI cards load correctly with today's collections, unpaid balance, MTD revenue, and invoice list with branch/date filtering.

### Tests for User Story 1
- [X] T007 [P] [US1] Implement unit tests for financial overview metric aggregation and invoice filtering in `test/admin-financial.test.ts`

### Implementation for User Story 1
- [X] T008 [P] [US1] Implement `getFinancialOverviewAction` and `getSalesInvoicesListAction` server actions in `src/actions/admin.ts`
- [X] T009 [P] [US1] Create `FinancialOverviewCards.tsx` component in `src/components/admin/financial/FinancialOverviewCards.tsx` rendering KPI cards (Today's collections, Unpaid invoices, MTD revenue, Credit Notes) with responsive badges
- [X] T010 [P] [US1] Create `SalesInvoicesTable.tsx` component in `src/components/admin/financial/SalesInvoicesTable.tsx` with search input, status filter tabs (`All`, `Paid`, `Unpaid`, `Overdue`, `Return`), date picker, and branch selector
- [X] T011 [US1] Implement main Financial Server Page in `src/app/admin/financial/page.tsx` with role guard (`requireStaff('admin', 'receptionist')`), fetching initial metrics and invoices from `financial.ts`
- [X] T012 [US1] Implement root coordinator component `FinancialHubManager.tsx` in `src/components/admin/financial/FinancialHubManager.tsx` with tab switcher and branch filter state

**Checkpoint**: At this point, User Story 1 is fully functional as a standalone MVP delivering financial visibility.

---

## Phase 4: User Story 2 - Front-Desk Fee Collection & Payment Recording (Priority: P1)

**Goal**: Cashier payment collection drawer/dialog (`RecordPaymentDialog`), supporting selectable payment modes (`Cash`, `Credit Card`, `Bank Transfer`, `Insurance`), creating ERPNext `Payment Entry` (`docstatus = 1`, `payment_type = 'Receive'`) with Redis idempotency, and updating invoice outstanding balance.

**Independent Test**: Submit a payment for an invoice; verify idempotency lock, submitted `Payment Entry` created in ERPNext, and invoice marked paid.

### Tests for User Story 2
- [X] T013 [P] [US2] Implement unit tests for payment recording with idempotency locking and ERPNext `Payment Entry` payload validation in `test/admin-financial.test.ts`

### Implementation for User Story 2
- [X] T014 [US2] Implement `recordClinicPaymentAction` in `src/actions/admin.ts` using Redis idempotency lock (`acquireIdempotencyLock`), creating ERPNext `Payment Entry` (`docstatus = 1`), updating invoice status, and compiling `ReceiptData`
- [X] T015 [P] [US2] Create `RecordPaymentDialog.tsx` modal component in `src/components/admin/financial/RecordPaymentDialog.tsx` with payment amount input, mode of payment selector (`Cash`, `Credit Card`, `Bank Transfer`, `Insurance`), reference code input, and loading states
- [X] T016 [US2] Integrate `RecordPaymentDialog` into `SalesInvoicesTable.tsx` and `FinancialHubManager.tsx` so clicking "تسجيل تحصيل / سداد" opens the modal for the selected invoice and triggers receipt modal on success

**Checkpoint**: At this point, User Stories 1 AND 2 are functional — staff can view invoices and collect payments with instant ERPNext double-entry sync.

---

## Phase 5: User Story 3 - Daily Cash Drawer & Shift Closeout Report (Priority: P2)

**Goal**: Shift closeout view (`DailyShiftCloseoutView`) calculating expected cash vs card vs transfer, entering physical counted drawer cash, computing discrepancy (Over/Short), locking and saving shift report to Redis (`financial:shift:...`) and emitting audit log.

**Independent Test**: Open shift closeout tab, view calculated breakdown, enter counted cash, verify discrepancy calculation and closeout persistence.

### Tests for User Story 3
- [X] T017 [P] [US3] Implement unit tests for shift drawer reconciliation, breakdown calculations, and discrepancy detection (Over/Short) in `test/admin-financial.test.ts`

### Implementation for User Story 3
- [X] T018 [US3] Implement `getDailyShiftSummaryAction` and `closeDailyShiftAction` server actions in `src/actions/admin.ts`, persisting locked shift reports to Redis key `financial:shift:<date>:<branch>:<period>` and logging to `src/lib/audit/logger.ts`
- [X] T019 [US3] Create `DailyShiftCloseoutView.tsx` component in `src/components/admin/financial/DailyShiftCloseoutView.tsx` displaying expected drawer cash, card totals, transfer totals, physical cash count input with live discrepancy feedback, shift notes, and closeout confirmation button
- [X] T020 [US3] Wire `DailyShiftCloseoutView` into `FinancialHubManager.tsx` under the "الخزينة اليومية وتقفيل الوردية" tab

**Checkpoint**: At this point, User Stories 1, 2, and 3 are functional — daily cashier register reconciliation is fully operational.

---

## Phase 6: User Story 4 - Thermal Receipt Printing & WhatsApp Sharing (Priority: P2)

**Goal**: Thermal 80mm printable receipt dialog (`ReceiptPrintModal`) using CSS `@media print`, 1-click WhatsApp web link with formatted Arabic text.

**Independent Test**: Trigger receipt for payment; verify 80mm print view and prefilled WhatsApp link generation.

### Tests for User Story 4
- [X] T021 [P] [US4] Implement unit tests for receipt compilation and Arabic WhatsApp link generation in `test/admin-financial.test.ts`

### Implementation for User Story 4
- [X] T022 [P] [US4] Create printable thermal receipt layout styles in `src/components/admin/financial/receipt-print.css` or Tailwind print utilities (`@media print` 80mm continuous paper roll, bold monospace numbers, clinic branding)
- [X] T023 [US4] Create `ReceiptPrintModal.tsx` in `src/components/admin/financial/ReceiptPrintModal.tsx` featuring receipt preview, "طباعة إيصال (80mm)" button triggering `window.print()`, and "مشاركة عبر واتساب" button launching preformatted WhatsApp chat
- [X] T024 [US4] Integrate `ReceiptPrintModal` into `FinancialHubManager.tsx` and `RecordPaymentDialog.tsx` to automatically pop open upon successful payment, and enable re-printing from the invoices table

**Checkpoint**: At this point, User Stories 1 through 4 are functional — patients receive instant thermal receipts and WhatsApp vouchers.

---

## Phase 7: User Story 5 - In-Desk Refunds & Credit Notes Issuance (Priority: P3)

**Goal**: Admin-authorized refund action creating ERPNext Return Sales Invoice (`is_return = 1`, `docstatus = 1`) via `issueRefund` (`src/modules/billing/refund.ts`).

**Independent Test**: Trigger refund as admin, verify credit note created and audit logged; verify non-admin blocked.

### Tests for User Story 5
- [X] T025 [P] [US5] Implement unit tests for `issueInvoiceRefundAction` asserting admin RBAC authorization check and error response for unauthorized staff in `test/admin-financial.test.ts`

### Implementation for User Story 5
- [X] T026 [US5] Implement `issueInvoiceRefundAction` in `src/actions/admin.ts` wrapping `issueRefund` (`src/modules/billing/refund.ts`), enforcing `requireStaff('admin')`, idempotency locking, and audit logging
- [X] T027 [P] [US5] Create `IssueRefundDialog.tsx` modal component in `src/components/admin/financial/IssueRefundDialog.tsx` with max refundable amount validation, refund reason input, admin password/role confirmation, and loading feedback
- [X] T028 [US5] Connect `IssueRefundDialog` to `SalesInvoicesTable.tsx` action menu (visible/enabled only when `staffRole === 'admin'`)

**Checkpoint**: All 5 user stories are functional and independently testable.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Accessibility, responsive polishing, and full quickstart validation.

- [X] T029 [P] Add accessibility labels (`aria-label`, keyboard focus traps) and RTL layout refinements across all financial dialogs and tables in `src/components/admin/financial/`
- [X] T030 [P] Implement responsive mobile/tablet layout optimization for financial cards and table scroll in `src/components/admin/financial/`
- [X] T031 Run end-to-end quickstart validation scenarios defined in `specs/002-financial-tab/quickstart.md` and execute test suite `npm test -- test/admin-financial.test.ts`

---

## Dependencies & Execution Order

### Phase Dependencies
- **Setup (Phase 1)**: Can start immediately.
- **Foundational (Phase 2)**: Depends on Setup completion — BLOCKS all user stories.
- **User Stories (Phase 3+)**: Depend on Foundational phase completion.
  - Can proceed sequentially in priority order (P1 → P2 → P3).
- **Polish (Phase 8)**: Depends on all desired user stories being completed.

### User Story Dependencies
- **User Story 1 (P1 - Overview & Invoices)**: Can start immediately after Foundational (Phase 2).
- **User Story 2 (P1 - Payment Recording)**: Can start after Foundational (Phase 2); integrates with US1's `SalesInvoicesTable`.
- **User Story 3 (P2 - Daily Shift Closeout)**: Can start after Foundational (Phase 2); reads payments recorded in US2.
- **User Story 4 (P2 - Thermal Receipt & WhatsApp)**: Can start after Foundational (Phase 2); consumes `ReceiptData` produced by US2.
- **User Story 5 (P3 - Refunds & Credit Notes)**: Can start after Foundational (Phase 2); operates on invoices listed in US1.

---

## Parallel Opportunities

```bash
# Phase 1 Parallel Setup:
Task T002: "Register /admin/financial navigation link in AdminSidebar.tsx"
Task T003: "Register /admin/financial navigation link in MobileNavDrawer.tsx"

# Phase 3 (US1) Parallel Tasks:
Task T007: "Implement unit tests for financial overview in test/admin-financial.test.ts"
Task T008: "Implement getFinancialOverviewAction and getSalesInvoicesListAction in src/actions/admin.ts"
Task T009: "Create FinancialOverviewCards.tsx in src/components/admin/financial/FinancialOverviewCards.tsx"
Task T010: "Create SalesInvoicesTable.tsx in src/components/admin/financial/SalesInvoicesTable.tsx"

# Phase 4 (US2) Parallel Tasks:
Task T013: "Implement unit tests for payment recording in test/admin-financial.test.ts"
Task T015: "Create RecordPaymentDialog.tsx in src/components/admin/financial/RecordPaymentDialog.tsx"

# Phase 6 (US4) Parallel Tasks:
Task T021: "Implement unit tests for receipt compilation in test/admin-financial.test.ts"
Task T022: "Create thermal receipt layout styles in receipt-print.css"
```

---

## Implementation Strategy

### MVP First (Phase 1, Phase 2, & User Story 1 Only)
1. Complete Phase 1: Setup (`dictionaries.ts`, `AdminSidebar.tsx`, `MobileNavDrawer.tsx`).
2. Complete Phase 2: Foundational (`financial-types.ts`, `financial.ts`, test harness).
3. Complete Phase 3: User Story 1 (`page.tsx`, `FinancialOverviewCards.tsx`, `SalesInvoicesTable.tsx`, `FinancialHubManager.tsx`).
4. **STOP and VALIDATE**: Verify that `/admin/financial` loads smoothly, displays clinic metrics, and lists invoices.
5. Deliver MVP.

### Incremental Delivery of Remaining Stories
1. Add **User Story 2**: In-desk payment collection dialog and ERPNext `Payment Entry` creation.
2. Add **User Story 3**: Daily cash drawer & shift closeout reconciliation (Z-report).
3. Add **User Story 4**: 80mm continuous thermal receipt printing and 1-click WhatsApp delivery.
4. Add **User Story 5**: Admin-authorized Credit Notes / Refunds via `src/modules/billing/refund.ts`.
5. Run **Phase 8**: Polish, accessibility, and end-to-end Vitest test execution.
