# Implementation Plan: Financial Hub Clean Architecture & Nested Routes

**Branch**: `005-financial-hub-nested-routes` | **Date**: 2026-11-02 | **Spec**: `specs/005-financial-hub-nested-routes/spec.md`

## Summary

Refactor the Financial Hub from a single-page query tab switcher (`/admin/financial?tab=...`) into an App Router Nested Route architecture (`/admin/financial/[ledger]`). Relocate and rename `tabs/*.tsx` into `views/*View.tsx`, eliminate client `useEffect` fetching by elevating queries to Server Components with Next.js 16 streaming Suspense, and isolate shared dialogs in a lightweight client layout shell.

---

## Technical Context

**Language/Version**: TypeScript 5.x (`strict: true`)  
**Primary Dependencies**: Next.js 16 (App Router, Turbopack, Server Actions), Tailwind CSS 4, shadcn/ui, Lucide React  
**Storage / Backend**: ERPNext Healthcare Module (REST API via `src/lib/erpnext/client.ts`)  
**Testing**: Vitest (`pnpm test`)  
**Target Platform**: Web application (Next.js server-rendered + client hydration)  
**Project Type**: Healthcare/Clinical SaaS Web Application  
**Performance Goals**: Sub-200ms route transitions; zero overfetching of inactive ledgers; sub-100ms client hydration  
**Constraints**: Zero hardcoded strings (all via `src/lib/i18n/dictionaries.ts`); no `any`; all 262 existing tests must continue passing.

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle / Rule | Compliance Status | Justification / Implementation Note |
|---|---|---|
| **No Silent Fallbacks (Fail Loud)** | ✅ PASS | All Server Components & views explicitly bubble errors to `error.tsx` or display loud error banners. |
| **No Hardcoded Values** | ✅ PASS | Route paths registered in `src/config/routes.ts` or `financial-types.ts`, all Arabic text via `dictionaries.ts`. |
| **Server Components Fetch Data** | ✅ PASS | Directly fixes the existing violation: elevates `getPaymentEntries` and `getRefundCreditNotes` from client `useEffect` to Server Components. |
| **Folder Architecture Contract** | ✅ PASS | Deletes `tabs/*.tsx` violation in `components/`; places view orchestrators in `views/` and route pages in `app/`. |
| **Clean Code & Function Limits** | ✅ PASS | Functions kept ≤ 20 lines; max nesting ≤ 3; strict type validation via Zod. |

---

## Project Structure

### Documentation (this feature)

```text
specs/005-financial-hub-nested-routes/
├── spec.md              # Feature specification
├── research.md          # Phase 0 architectural findings
├── plan.md              # This implementation plan
├── data-model.md        # Phase 1 data entities and route contracts
├── quickstart.md        # Phase 1 verification and run scenarios
└── contracts/           # Phase 1 route & component interfaces
    ├── route-contracts.md
    └── view-interfaces.md
```

### Source Code Architecture

```text
src/
├── app/admin/financial/
│   ├── layout.tsx                     # Shared executive header + navigation bar + modal provider
│   ├── page.tsx                       # Redirects to /admin/financial/invoices
│   ├── loading.tsx                    # Shared skeleton loader
│   ├── invoices/
│   │   ├── page.tsx                   # RSC: queries invoices, renders InvoicesLedgerView
│   │   └── loading.tsx
│   ├── payments/
│   │   ├── page.tsx                   # RSC: queries payments, renders PaymentsLedgerView
│   │   └── loading.tsx
│   ├── refunds/
│   │   ├── page.tsx                   # RSC: queries credit notes, renders RefundsLedgerView
│   │   └── loading.tsx
│   ├── closeout/
│   │   ├── page.tsx                   # RSC: queries shift summary, renders ShiftCloseoutView
│   │   └── loading.tsx
│   ├── insurance/
│   │   ├── page.tsx                   # RSC: queries insurance claims, renders InsuranceLedgerView
│   │   └── loading.tsx
│   └── accruals/
│       └── page.tsx                   # RSC: renders AccrualsLedgerView (Phase 1 placeholder)
│
├── components/admin/financial/
│   ├── FinancialNavBar.tsx            # Clean sub-navigation component using standard Next.js <Link>
│   ├── FinancialOverviewCards.tsx     # KPI cards (rendered strictly on invoices route)
│   ├── SalesInvoicesTable.tsx         # Reusable table component
│   ├── RecordPaymentDialog.tsx        # Reusable modal
│   ├── IssueRefundDialog.tsx          # Reusable modal
│   ├── ReceiptPrintModal.tsx          # Reusable modal
│   └── views/                         # Full screen view containers (moved from tabs/)
│       ├── InvoicesLedgerView.tsx
│       ├── PaymentsLedgerView.tsx
│       ├── RefundsLedgerView.tsx
│       ├── ShiftCloseoutView.tsx
│       ├── InsuranceLedgerView.tsx
│       └── AccrualsLedgerView.tsx
```

---

## Complexity Tracking

No constitution violations. Replaces an ad-hoc client-side tab state machine with native Next.js nested routes, reducing code complexity and eliminating client-side data waterfalls.
