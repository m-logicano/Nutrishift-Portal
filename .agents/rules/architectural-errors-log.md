# Architectural Errors & Anti-Patterns Log

> **Purpose**: A permanent record of architectural mistakes made in this codebase, the root causes, their impact, and the exact rules established to prevent repeating them.
> **Mandatory**: Every agent MUST read this file before designing multi-view screens, data-fetching flows, or folder structures.

---

## Error Case #001: The "Tab-View Monolith" & Component Folder Violation

- **Date**: 2026-11-02
- **Feature**: Financial Hub (`/admin/financial`)
- **Status**: Identified, Root Cause Analyzed, Architecture Refactor Planned (`specs/005-financial-hub-nested-routes`)

---

### 1. What Went Wrong (The Symptom)

When asked to expand the Financial Hub into 6 sub-ledgers (Invoices, Payments, Refunds, Shift Closeout, Insurance, Doctor Accruals), the architecture was implemented as:
1. **Single-Page Query Tabs**: A single URL `/admin/financial?tab=[name]` driving conditional rendering inside a monolithic client component (`FinancialHubManager.tsx`).
2. **Folder Role Violation**: Placing 6 entire screens/sub-ledgers inside `src/components/admin/financial/tabs/*.tsx`.
3. **Coupled Presentation Naming**: Naming domain sub-ledgers after their temporary visual container: `InvoicesTab.tsx`, `PaymentsLedgerTab.tsx`, `RefundsTab.tsx`.
4. **Client-Side Data Waterfalls**: Fetching data inside client components using `useEffect` (`PaymentsLedgerTab`, `RefundsTab`) instead of Next.js Server Components.

---

### 2. Why It Happened (Root Cause Analysis)

1. **Confusing "Visual Tabs" with "Architectural Structure"**:
   - The UI concept of "tabs" was mistaken for a reason to keep everything in one Next.js route page (`page.tsx`).
   - The agent treated 6 completely distinct accounting ledgers (Accounts Receivable, Cash/Bank Receipts, Sales Returns, POS Register Balancing, Insurance Claims, Provider Accruals) as if they were simple form tabs on a single settings card.
2. **Ignoring User Persona Workflow**:
   - In accounting and back-office clinic operations, reconciliation requires **side-by-side comparison** across dual monitors (e.g. comparing Invoices in Window 1 with Payments in Window 2).
   - In-page client tabs physically prevented middle-clicking or right-clicking "Open in new window", forcing the user to toggle back and forth and losing local filter state.
3. **Violating Folder Single Responsibility**:
   - `src/components/` is meant for reusable, presentational UI widgets (tables, cards, dialogs, buttons).
   - The files in `tabs/*.tsx` were not components: they managed state, fetched data, handled search inputs, and calculated ledger totals. They were full **Page Views**.

---

### 3. The Technical Consequences & Costs

| Area | Impact of the Wrong Architecture |
|---|---|
| **Server Overfetching** | Every visit to `/admin/financial` (even for Refunds) executed 3 heavy ERPNext queries (`getFinancialOverview`, `getSalesInvoicesList({ limit: 50 })`, `getDailyShiftSummary`) and serialized all data into HTML for nothing. |
| **Client Waterfall** | Client tab mounted, rendered a blank/loading state, then triggered a secondary client-side `useEffect` query to fetch its actual ledger data. |
| **UI Bleed / State Leak** | The shared KPI overview strip ("مقبوضات اليوم", "فواتير قيد التحصيل") bled into unrelated tabs (Refunds, Insurance, Accruals) because it sat in the shared client wrapper. |
| **Bundle Bloat** | All 6 ledgers, their tables, and their modals were bundled into a single client JavaScript bundle chunk loaded on first paint. |
| **False Badges** | Ledger counters (like insurance count) filtered the top 50 invoices fetched on the main page, showing wrong badge counts when data exceeded 50 records. |

---

### 4. The Established Rules to Prevent Recurrence

#### Rule 1: The "Same Data Object" Tab Test
> **Never use in-page query tabs (`?tab=...`) unless all views operate on the exact same pre-fetched data object.**
> - ✅ **Valid Tab Use**: A patient profile card switching between "Contact Info" and "Demographics" from one already-loaded patient record.
> - ❌ **Invalid Tab Use (FORBIDDEN)**: Switching between different database entities, ledgers, or tables (Invoices vs Payments vs Refunds). These **MUST** be Next.js Nested Routes (`/invoices`, `/payments`, `/refunds`).

#### Rule 2: Component vs View Separation
> **`src/components/` is strictly for reusable UI widgets. Never put full-screen views, data-fetching screens, or sub-ledgers directly in `components/`.**
> - Page-level containers belong in `src/app/...` routes or `src/components/.../views/` (or `src/features/.../views/`).
> - Reusable widgets (tables, modals, cards) belong in `src/components/.../`.

#### Rule 3: No Presentation Leaks in Naming
> **Never name a domain file after a visual widget.**
> - ❌ Forbidden: `PaymentsTab.tsx`, `PatientAccordionItem.tsx`, `BillingModalBody.tsx`.
> - ✅ Required: `PaymentsLedgerView.tsx`, `PatientSummaryCard.tsx`, `BillingForm.tsx`.

#### Rule 4: Server Components First for Initial Data
> **Never fetch initial page data with `useEffect` in a client component.**
> - The Next.js route `page.tsx` must be a Server Component (RSC) that fetches data and streams it via `<Suspense>`.
> - Interactive search/filters must update URL `searchParams`, allowing the server component to re-validate cleanly.
