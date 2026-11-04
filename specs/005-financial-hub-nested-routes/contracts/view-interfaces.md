# View Interfaces & Component Contracts

**Feature**: `005-financial-hub-nested-routes`  
**Date**: 2026-11-02  

---

## 1. Views Architecture Contract

All view containers in `src/components/admin/financial/views/` must:
1. Accept server-fetched data as initial props (no initial client fetch on mount).
2. Use Server Actions or URL search parameters for mutations/re-fetching.
3. Remain pure view controllers, delegating UI rendering to dumb components (`SalesInvoicesTable`, etc.).

---

## 2. InvoicesLedgerView

```typescript
// src/components/admin/financial/views/InvoicesLedgerView.tsx
export interface InvoicesLedgerViewProps {
  invoices: SalesInvoiceRecord[];
  metrics: FinancialOverviewMetrics;
  staffRole?: string;
  branchName: string;
}
```

## 3. PaymentsLedgerView

```typescript
// src/components/admin/financial/views/PaymentsLedgerView.tsx
export interface PaymentsLedgerViewProps {
  initialEntries: PaymentEntryRecord[];
  totalAmount: number;
  cashTotal: number;
  cardTotal: number;
  transferTotal: number;
  branchName: string;
  currentSearch?: string;
  currentMode?: string;
}
```

## 4. RefundsLedgerView

```typescript
// src/components/admin/financial/views/RefundsLedgerView.tsx
export interface RefundsLedgerViewProps {
  initialRecords: RefundCreditNoteRecord[];
  totalRefundAmount: number;
  branchName: string;
  currentSearch?: string;
}
```

## 5. ShiftCloseoutView

```typescript
// src/components/admin/financial/views/ShiftCloseoutView.tsx
export interface ShiftCloseoutViewProps {
  summary: ShiftCloseoutSummary;
  staffName: string;
  branchName: string;
}
```

## 6. InsuranceLedgerView

```typescript
// src/components/admin/financial/views/InsuranceLedgerView.tsx
export interface InsuranceLedgerViewProps {
  invoices: SalesInvoiceRecord[];
  branchName: string;
}
```

## 7. AccrualsLedgerView

```typescript
// src/components/admin/financial/views/AccrualsLedgerView.tsx
export interface AccrualsLedgerViewProps {
  // Coming soon roadmap view
}
```
