# Feature Specification: Financial Hub Clean Architecture & Nested Routes

**Feature Branch**: `005-financial-hub-nested-routes`  
**Created**: 2026-11-02  
**Status**: Ready for Implementation  
**Input**: Architectural refactoring of Financial Hub from single-page query tabs to Next.js App Router Nested Sub-routes with Server Component data fetching and Clean Architecture folder boundaries.

---

## 1. Problem Statement & Motivation

1. **Folder Role Violation**: `src/components/admin/financial/tabs/*.tsx` holds full-fledged domain sub-ledgers (Invoices, Payments, Refunds, Closeout, Insurance, Accruals) that manage business state, filters, and lifecycle logic. `src/components/` is meant for reusable presentational UI, not full page views.
2. **Violation of Data Fetching Rule (`.agents/rules/code-patterns.md`)**: The rule states *"Server Components fetch data — never fetch in client components unless real-time"*. Currently, `PaymentsLedgerTab` and `RefundsTab` run client-side `useEffect` waterfalls.
3. **Overfetching & Scalability Bottleneck**: Loading `/admin/financial` executes 3 heavy ERPNext queries on the server (`getFinancialOverview`, `getSalesInvoicesList({ limit: 50 })`, `getDailyShiftSummary`) even if the user only wanted to view Refunds or Payments.
4. **Accountant Workflow Impairment**: Accountants need to compare ledgers side-by-side across dual monitors. A single-page tab switcher prevents opening sub-ledgers in independent browser windows.

---

## 2. User Scenarios & Prioritized Requirements

### User Story 1 - Dedicated Ledger Sub-routes (Priority: P1)
As an accountant or receptionist, I want clean, dedicated URLs for each financial sub-ledger (`/admin/financial/invoices`, `/admin/financial/payments`, `/admin/financial/refunds`, `/admin/financial/closeout`, `/admin/financial/insurance`, `/admin/financial/accruals`) so that I can open multiple ledgers in separate browser windows to reconcile accounts side-by-side.

**Acceptance Scenarios**:
1. **Given** a user navigates to `/admin/financial`, **When** the page loads, **Then** it cleanly redirects to `/admin/financial/invoices`.
2. **Given** a user navigates directly to `/admin/financial/payments`, **When** the server renders the page, **Then** ONLY payment entries are queried from ERPNext, with zero sales invoice or shift closeout query overhead.
3. **Given** an accountant middle-clicks (or right-clicks "Open in new window") on "سجل المقبوضات" in the sidebar or sub-navigation, **Then** it opens `/admin/financial/payments` in a distinct browser tab with full independent state.

---

### User Story 2 - Server Component Data Fetching & Zero Client Waterfalls (Priority: P1)
As a clinic operator, I want each sub-ledger route to fetch its data server-side with streaming `<Suspense>` skeletons so that pages load fast without client `useEffect` layout shifts or secondary waterfalls.

**Acceptance Scenarios**:
1. **Given** a request to `/admin/financial/refunds`, **When** the page renders, **Then** the credit notes are fetched on the server in `refunds/page.tsx` and streamed to the client with zero client-side `useEffect` fetching.
2. **Given** a search or filter change in any sub-ledger (e.g. searching invoices or filtering payments by payment mode), **When** the user applies the filter, **Then** it updates URL search parameters (`?search=...&mode=...`) and the server component re-validates cleanly.

---

### User Story 3 - Clean Component & View Hierarchy (Priority: P2)
As a developer, I want all full-screen ledger views removed from `src/components/admin/financial/tabs/` and moved into dedicated view components (`src/components/admin/financial/views/*.tsx`) with presentational components strictly separated, so that the codebase complies with industry clean architecture standards.

**Acceptance Scenarios**:
1. **Given** `src/components/admin/financial/`, **Then** the folder contains strictly presentational components (`SalesInvoicesTable.tsx`, `FinancialOverviewCards.tsx`, `ReceiptPrintModal.tsx`, etc.).
2. **Given** the sub-views, **Then** they are named after their business domain (`InvoicesLedgerView.tsx`, `PaymentsLedgerView.tsx`, `RefundsLedgerView.tsx`), eliminating presentation-coupled names (`*Tab.tsx`).

---

### User Story 4 - Shared Executive Layout & Global Modals (Priority: P2)
As a cashier, I want the executive header, quick-action buttons ("تحصيل سريع / سداد", "تحديث البيانات"), sub-navigation bar, and payment/refund modals shared smoothly across all financial sub-routes via Next.js `layout.tsx`.

**Acceptance Scenarios**:
1. **Given** navigating between `/admin/financial/invoices` and `/admin/financial/payments`, **When** the transition happens, **Then** the top executive header remains mounted without flickering.
2. **Given** clicking "تحصيل سريع / سداد" on any sub-route, **When** the dialog opens and succeeds, **Then** the active route re-validates its data.
