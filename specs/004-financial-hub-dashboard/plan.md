# Implementation Plan: Financial Hub Multi-Tab Architecture

**Spec**: `specs/004-financial-hub-dashboard/spec.md`  
**Parent Artifact**: `financial-tab-final-plan.md`  
**Status**: Approved

---

## 1. Architectural Blueprint

### Layer Responsibilities

```
┌─────────────────────────────────────────────────────────────┐
│ Presentation Layer (React Client Components)                │
│ src/components/admin/financial/                             │
│   ├── FinancialHubManager.tsx (Coordinator + State Manager) │
│   ├── FinancialTabBar.tsx (6-Tab Navigation Bar)            │
│   └── tabs/                                                 │
│       ├── InvoicesTab.tsx                                   │
│       ├── PaymentsLedgerTab.tsx                             │
│       ├── RefundsTab.tsx                                    │
│       ├── ShiftCloseoutTab.tsx                              │
│       ├── InsuranceTab.tsx                                  │
│       └── AccrualsTab.tsx                                   │
└──────────────────────────────┬──────────────────────────────┘
                               │ invokes Server Actions
┌──────────────────────────────▼──────────────────────────────┐
│ Action Layer (Server Actions with Next.js Cache & Reval)    │
│ src/actions/financial.ts                                    │
│   ├── getPaymentEntriesAction                               │
│   ├── getRefundCreditNotesAction                            │
│   └── (proxies/wrappers for financial operations)           │
└──────────────────────────────┬──────────────────────────────┘
                               │ calls Business Modules
┌──────────────────────────────▼──────────────────────────────┐
│ Module / Domain Data Access Layer                           │
│ src/modules/admin/                                          │
│   ├── financial.ts (Overview, Invoices, Shift Closeout)     │
│   ├── financial-types.ts (Enums, Types, Tab Constants)      │
│   ├── financial-payments.ts (Payment Entry Queries)         │
│   └── financial-refunds.ts (Credit Note / Return Queries)   │
└──────────────────────────────┬──────────────────────────────┘
                               │ invokes ERPNext API Client
┌──────────────────────────────▼──────────────────────────────┐
│ Infrastructure Layer (ERPNext REST Client)                  │
│ src/lib/erpnext/client.ts (erpFetch, GET/POST/PUT)          │
└─────────────────────────────────────────────────────────────┘
```

---

## 2. File Change Inventory

### New Files to Create

1. `src/modules/admin/financial-payments.ts`:
   - `getPaymentEntriesList(params)`: Fetch submitted `Payment Entry` documents from ERPNext with filters (posting_date range, mode_of_payment, party_name).
2. `src/modules/admin/financial-refunds.ts`:
   - `getRefundsList(params)`: Fetch `Sales Invoice` documents where `is_return=1`.
3. `src/actions/financial.ts`:
   - Server Actions for payments ledger and refunds queries with input validation.
4. `src/components/admin/financial/FinancialTabBar.tsx`:
   - Unified tab switcher supporting all 6 tabs, badge counts, icons, and keyboard/touch navigation.
5. `src/components/admin/financial/tabs/InvoicesTab.tsx`:
   - Extracted from `FinancialHubManager`, containing invoices filtering, table, and pagination.
6. `src/components/admin/financial/tabs/ShiftCloseoutTab.tsx`:
   - Extracted from `FinancialHubManager`, containing shift closeout summary and submit flows.
7. `src/components/admin/financial/tabs/PaymentsLedgerTab.tsx`:
   - Data table for submitted payment entries.
8. `src/components/admin/financial/tabs/RefundsTab.tsx`:
   - Data table for refund credit notes and quick button to open `IssueRefundDialog`.
9. `src/components/admin/financial/tabs/InsuranceTab.tsx`:
   - Data table showing insurance-backed invoices.
10. `src/components/admin/financial/tabs/AccrualsTab.tsx`:
    - Structured "Coming Soon" card with roadmap for Phase 2 doctor commission and payroll integration.

### Existing Files to Modify

1. `src/modules/admin/financial-types.ts`:
   - Add `FINANCIAL_HUB_TABS` object and `FinancialHubTab` type.
   - Add types for Payment Entry rows and Refund rows.
2. `src/components/admin/financial/FinancialHubManager.tsx`:
   - Replace local `useState<'invoices' | 'closeout'>` with `useSearchParams()` URL query parameter sync.
   - Embed `<FinancialTabBar />` and conditional tab rendering.
   - Add visible error alert state for fail-loud resilience.
3. `src/lib/i18n/dictionaries.ts`:
   - Extend `financial` dictionary with new tab keys (`tabPayments`, `tabRefunds`, `tabInsurance`, `tabAccruals`, etc.) in both Arabic and English.
4. `src/components/admin/AdminSidebar.tsx`:
   - Add financial sub-navigation items or dropdown.
5. `src/components/admin/MobileNavDrawer.tsx`:
   - Ensure parity with desktop navigation.

---

## 3. Strict Compliance Checklist

- [x] **No split-brain architecture**: Follows existing `src/components/admin/financial/`, `src/modules/admin/`, and `src/actions/` layout.
- [x] **No silent fallbacks**: Error alerts prominently displayed on action/fetch failures.
- [x] **No hardcoded strings**: Tab names declared as const in `financial-types.ts`.
- [x] **TypeScript Strict**: Explicit typing on all inputs, outputs, and component props.
- [x] **Verification Gate**: `pnpm lint && pnpm type-check && pnpm test && pnpm build` must pass after each phase.
