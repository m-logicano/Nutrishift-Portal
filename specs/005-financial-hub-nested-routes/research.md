# Phase 0: Research & Architectural Decisions

**Feature**: `005-financial-hub-nested-routes`  
**Date**: 2026-11-02  

---

## Decision 1: Next.js App Router Nested Routes vs Single Page Tabs

- **Decision**: Migrate `/admin/financial` into a nested route hierarchy with a shared client layout and server component route pages.
- **Rationale**:
  1. Next.js App Router is designed around parallel & nested routing (`layout.tsx` + `page.tsx`).
  2. Each financial ledger is an autonomous sub-domain with different ERPNext doctypes (`Sales Invoice`, `Payment Entry`, `POS Closing Entry`).
  3. Eliminates the client waterfall (`useEffect` inside tabs) and enforces the project mandate: *"Server Components fetch data — never fetch in client components unless real-time"*.
  4. Allows accountants to open multiple sub-ledgers side-by-side in separate browser windows for reconciliation.
  5. Per-route code splitting ensures only the active sub-ledger's bundle is downloaded by the browser.
- **Alternatives Considered**:
  - *Keep single-page query tabs (`?tab=...`)*: Rejected because it causes massive overfetching on the server, mixes 6 independent sub-ledgers into one fat client bundle, prevents side-by-side multi-window accounting reconciliation, and violates data-fetching rules.

---

## Decision 2: Folder Taxonomy & Component Role Boundaries

- **Decision**:
  - `src/app/admin/financial/`: Contains route segments (`layout.tsx`, `invoices/page.tsx`, `payments/page.tsx`, etc.).
  - `src/components/admin/financial/views/`: Contains the screen orchestrator views (`InvoicesLedgerView.tsx`, `PaymentsLedgerView.tsx`, `RefundsLedgerView.tsx`, etc.).
  - `src/components/admin/financial/`: Contains pure reusable UI components (`SalesInvoicesTable.tsx`, `FinancialOverviewCards.tsx`, `RecordPaymentDialog.tsx`, `ReceiptPrintModal.tsx`, `IssueRefundDialog.tsx`).
  - Delete `src/components/admin/financial/tabs/*.tsx`.
- **Rationale**:
  - In Clean Architecture and Feature-Sliced Design, a component named `*Tab.tsx` leaks the CSS styling mechanism into the domain name. If displayed as a full page or accordion tomorrow, the name becomes absurd.
  - Putting screen-level views directly inside `src/components/...` violates folder Single Responsibility. Grouping views in `views/` and pure UI widgets in root components clearly demarcates smart view containers from dumb presentational components.

---

## Decision 3: Shared Modals & Cross-Route Actions Coordination

- **Decision**: Host global dialogs (`RecordPaymentDialog`, `IssueRefundDialog`, `ReceiptPrintModal`) inside `src/app/admin/financial/layout.tsx` or a thin client shell (`FinancialLayoutClient.tsx`), triggered either by URL query parameters (e.g. `?modal=record-payment&invoice=...`) or via a lightweight React Context.
- **Rationale**:
  - URL query parameter modal triggers (e.g., `/admin/financial/invoices?action=pay&invoice=ACC-SINV-2026-00012`) make modal states bookmarkable and shareable.
  - The shared layout preserves the top executive header across sub-route navigations without unmounting.

---

## Decision 4: Server-Side Data Fetching & URL Filter Synchronization

- **Decision**: Filters (e.g., `mode`, `search`, `page`) are read directly from Next.js Page `searchParams: Promise<{ [key: string]: string | undefined }>`.
- **Rationale**:
  - Compatible with Next.js 16 dynamic searchParams.
  - Server components directly pass these filters to `getPaymentEntriesList({ mode, search })` or `getSalesInvoicesList({ ... })`.
  - Next.js auto-caches and deduplicates requests with fast streaming fallback `<Suspense>`.
