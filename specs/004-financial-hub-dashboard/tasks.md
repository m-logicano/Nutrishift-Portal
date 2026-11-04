# Tasks: Financial Hub Multi-Tab Separation & Management Dashboard

**Spec**: `specs/004-financial-hub-dashboard/spec.md`  
**Plan**: `specs/004-financial-hub-dashboard/plan.md`  
**Verification Gate**: `pnpm lint && pnpm type-check && pnpm test && pnpm build` after every phase.

---

## Phase 1: Core Tab Infrastructure & URL Sync (Foundational)

**Purpose**: Establish the 6-tab navigation system, extract existing views into dedicated tab components, wire up URL parameter synchronization (`?tab=...`), and update i18n and sidebar navigation.

- [X] T001 **Extend `src/modules/admin/financial-types.ts`**:
  - Add `FINANCIAL_HUB_TABS` constant (`INVOICES`, `PAYMENTS`, `REFUNDS`, `CLOSEOUT`, `INSURANCE`, `ACCRUALS`).
  - Add `FinancialHubTab` union type and `DEFAULT_FINANCIAL_TAB`.
  - Add types for Payments Ledger item and Refunds item.

- [X] T002 **Update `src/lib/i18n/dictionaries.ts`**:
  - Add dictionary keys under `financial`: `tabInvoices`, `tabPayments`, `tabRefunds`, `tabShiftCloseout`, `tabInsurance`, `tabAccruals`, `paymentsLedgerTitle`, `refundsTitle`, `insuranceTitle`, `accrualsTitle`, `comingSoonAccrualsTitle`, `comingSoonAccrualsDesc`, `viewDetails`, etc.

- [X] T003 **Create `src/components/admin/financial/FinancialTabBar.tsx`**:
  - Clean responsive tab bar for 6 financial views.
  - Icons for each tab (FileText, Wallet, RotateCcw, Clock, ShieldCheck, UserCheck).
  - Badge counts (for invoices and payments).
  - ARIA role="tablist", keyboard navigation support.

- [X] T004 **Create `src/components/admin/financial/tabs/InvoicesTab.tsx`**:
  - Extract the invoices filtering, status badges, overview cards, and `SalesInvoicesTable` integration from `FinancialHubManager`.

- [X] T005 **Create `src/components/admin/financial/tabs/ShiftCloseoutTab.tsx`**:
  - Extract the daily shift closeout view and action handling from `FinancialHubManager`.

- [X] T006 **Create initial placeholder tabs**:
  - `src/components/admin/financial/tabs/PaymentsLedgerTab.tsx`
  - `src/components/admin/financial/tabs/RefundsTab.tsx`
  - `src/components/admin/financial/tabs/InsuranceTab.tsx`
  - `src/components/admin/financial/tabs/AccrualsTab.tsx`

- [X] T007 **Refactor `src/components/admin/financial/FinancialHubManager.tsx`**:
  - Replace localized tab `useState` with `useSearchParams()` and `useRouter().replace()`.
  - Connect `FinancialTabBar` with active tab sync.
  - Implement visible fail-loud error alert (`refreshError`) on action errors without re-throwing in event handlers.
  - Render active tab component dynamically.

- [X] T008 **Update Sidebar & Mobile Navigation**:
  - Update `src/components/admin/AdminSidebar.tsx` and `src/components/admin/MobileNavDrawer.tsx` to support financial sub-links or expandable menu items.

- [X] T009 **Phase 1 Verification Gate**:
  - Run `pnpm lint && pnpm type-check && pnpm test && pnpm build` to confirm clean compilation and zero regressions. All passed!

---

## Phase 2: Payments Ledger Tab (Real Data Integration)

**Purpose**: Implement live data fetching and display of ERPNext `Payment Entry` documents.

- [X] T010 **Create `src/modules/admin/financial-payments.ts`**:
  - Implement `getPaymentEntriesList(filters)` to query ERPNext `Payment Entry` doctype (`docstatus: 1`).
  - Calculate summary totals (total received, cash vs electronic).

- [X] T011 **Create `src/actions/financial.ts`**:
  - Implement `getPaymentEntriesAction(filters)` server action with Zod input validation.

- [X] T012 **Implement `src/components/admin/financial/tabs/PaymentsLedgerTab.tsx`**:
  - Filter bar (Date range, Payment mode: Cash / POS Card / InstaPay / Vodafone Cash, search query).
  - Payments table rendering voucher ID, date, mode, party/patient, amount, and reference invoice.
  - Action button to trigger quick payment modal or view receipt.

- [X] T013 **Phase 2 Verification Gate**:
  - Run verification gate commands. All passed!

---

## Phase 3: Refunds & Credit Notes Tab (Real Data Integration)

**Purpose**: Surface return sales invoices (`is_return=1`) and link with `IssueRefundDialog`.

- [X] T014 **Create `src/modules/admin/financial-refunds.ts`**:
  - Implement `getRefundCreditNotesList(filters)` querying `Sales Invoice` with `is_return: 1`.

- [X] T015 **Add Refund Server Action in `src/actions/financial.ts`**:
  - Add `getRefundCreditNotesAction(filters)` with validation.

- [X] T016 **Implement `src/components/admin/financial/tabs/RefundsTab.tsx`**:
  - Refunds list showing credit note number, original invoice, patient name, return amount, and posting date.
  - "Issue New Refund" trigger button opening existing `IssueRefundDialog`.

- [X] T017 **Phase 3 Verification Gate**:
  - Run verification gate commands. All passed!

---

## Phase 4: Insurance Tab (Real Invoices Data)

**Purpose**: Display invoices with insurance coverage using existing ERPNext custom fields.

- [X] T018 **Implement `src/components/admin/financial/tabs/InsuranceTab.tsx`**:
  - Filter `Sales Invoice` records where `custom_insurance_company` is present.
  - Display policy number, insurance company, covered amount, co-pay, and patient details.

- [X] T019 **Phase 4 Verification Gate**:
  - Run verification gate commands. All passed!

---

## Phase 5: Accruals & Polish

**Purpose**: Complete Doctor Accruals placeholder view and documentation.

- [X] T020 **Refine `src/components/admin/financial/tabs/AccrualsTab.tsx`**:
  - Render an informative, card-based interface explaining Phase 2 doctor commission and payroll integration with ERPNext `Healthcare Practitioner`.
- [X] T021 **Full End-to-End Verification**:
  - Run full suite: `pnpm lint && pnpm type-check && pnpm test && pnpm build`. All verification gates passed!
