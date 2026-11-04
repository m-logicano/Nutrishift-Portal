# Tasks: Financial Hub Clean Architecture & Nested Routes

**Branch**: `005-financial-hub-nested-routes` | **Date**: 2026-11-02  
**Input**: Design documents from `specs/005-financial-hub-nested-routes/` (`plan.md`, `spec.md`, `data-model.md`, `contracts/`)

---

## Phase 1: Foundational Setup (Views Migration & Routing Infrastructure)

**Purpose**: Move views from `tabs/*.tsx` to `views/*View.tsx` and establish shared Next.js layout infrastructure.

- [X] T001 Create view directory `src/components/admin/financial/views/`
- [X] T002 Move & rename `src/components/admin/financial/tabs/InvoicesTab.tsx` → `src/components/admin/financial/views/InvoicesLedgerView.tsx`
- [X] T003 Move & rename `src/components/admin/financial/tabs/PaymentsLedgerTab.tsx` → `src/components/admin/financial/views/PaymentsLedgerView.tsx`
- [X] T004 Move & rename `src/components/admin/financial/tabs/RefundsTab.tsx` → `src/components/admin/financial/views/RefundsLedgerView.tsx`
- [X] T005 Move & rename `src/components/admin/financial/tabs/ShiftCloseoutTab.tsx` → `src/components/admin/financial/views/ShiftCloseoutView.tsx`
- [X] T006 Move & rename `src/components/admin/financial/tabs/InsuranceTab.tsx` → `src/components/admin/financial/views/InsuranceLedgerView.tsx`
- [X] T007 Move & rename `src/components/admin/financial/tabs/AccrualsTab.tsx` → `src/components/admin/financial/views/AccrualsLedgerView.tsx`
- [X] T008 Delete directory `src/components/admin/financial/tabs/`
- [X] T009 Create `src/components/admin/financial/FinancialSubNav.tsx` replacing `FinancialTabBar.tsx` with standard `<Link>` navigation
- [X] T010 Create `src/app/admin/financial/layout.tsx` (Shared executive header, `FinancialSubNav`, modal dialog wrappers)
- [X] T011 Create `src/app/admin/financial/loading.tsx` (Streaming skeleton fallback)
- [X] T012 Update `src/app/admin/financial/page.tsx` to issue permanent redirect to `/admin/financial/invoices`

---

## Phase 2: User Story 1 & 2 - Server Component Routes (Priority: P1)

**Purpose**: Create dedicated Server Component route pages with streaming Suspense and direct server-side data fetching.

- [X] T013 Create `src/app/admin/financial/invoices/page.tsx` (Server Component: queries `getSalesInvoicesList` & `getFinancialOverview`, passes to `InvoicesLedgerView`)
- [X] T014 Create `src/app/admin/financial/payments/page.tsx` (Server Component: parses `searchParams` for `mode`/`search`, queries `getPaymentEntriesList`, passes to `PaymentsLedgerView`)
- [X] T015 Create `src/app/admin/financial/refunds/page.tsx` (Server Component: parses `searchParams`, queries `getRefundCreditNotesList`, passes to `RefundsLedgerView`)
- [X] T016 Create `src/app/admin/financial/closeout/page.tsx` (Server Component: queries `getDailyShiftSummary`, passes to `ShiftCloseoutView`)
- [X] T017 Create `src/app/admin/financial/insurance/page.tsx` (Server Component: queries filtered insurance invoices, passes to `InsuranceLedgerView`)
- [X] T018 Create `src/app/admin/financial/accruals/page.tsx` (Server Component: renders `AccrualsLedgerView`)
- [X] T019 Update `PaymentsLedgerView.tsx` and `RefundsLedgerView.tsx` to accept server initial data props and eliminate `useEffect` on mount

---

## Phase 3: User Story 4 - Navigation & Sidebar Synchronization (Priority: P2)

**Purpose**: Synchronize sidebar and mobile navigation to use clean nested route paths.

- [X] T020 Update `src/components/admin/AdminSidebar.tsx`: replace `?tab=...` subItems with `/admin/financial/invoices`, `/payments`, etc.
- [X] T021 Update `src/components/admin/MobileNavDrawer.tsx`: replace `?tab=...` links with clean sub-route paths
- [X] T022 Clean up obsolete `FinancialHubManager.tsx` and `FinancialTabBar.tsx` once sub-routes are verified

---

## Phase 4: Testing & Verification Gate (Priority: P1)

**Purpose**: Ensure full test coverage, TypeScript compliance, and build integrity.

- [X] T023 Update `test/admin-financial-tabs.test.ts` to test route paths and sub-ledger contracts instead of tab switcher state
- [X] T024 Run `npx tsc --noEmit` and verify 0 type errors
- [X] T025 Run `pnpm test --run` and verify all 265 tests pass
- [X] T026 Run `pnpm build` and verify Next.js 16 production build compiles with 0 errors
