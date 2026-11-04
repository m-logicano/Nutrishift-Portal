# Data Model & Route Entities: Financial Hub

**Feature**: `005-financial-hub-nested-routes`  
**Date**: 2026-11-02  

---

## 1. Route Path Registry

| Route Path | Sub-Ledger Entity | Primary ERPNext DocType | Server Query Method |
|---|---|---|---|
| `/admin/financial` | Root Redirect | — | Permanent/Temporary redirect to `/admin/financial/invoices` |
| `/admin/financial/invoices` | Accounts Receivable | `Sales Invoice` | `getSalesInvoicesList({ limit, branch })` |
| `/admin/financial/payments` | Cash & Bank Receipts | `Payment Entry` | `getPaymentEntriesList({ modeOfPayment, searchQuery, limit })` |
| `/admin/financial/refunds` | Sales Returns / Credit Notes | `Sales Invoice (is_return=1)` | `getRefundCreditNotesList({ searchQuery, limit })` |
| `/admin/financial/closeout` | Cashier Register Settlement | `POS Closing Entry` | `getDailyShiftSummary(undefined, branch)` |
| `/admin/financial/insurance` | Third-Party Claims | `Sales Invoice (insurance)` | `getSalesInvoicesList({ isInsurance: true })` |
| `/admin/financial/accruals` | Doctor Accruals & Liabilities | Planned Phase 2/3 Contract | — (Roadmap placeholder) |

---

## 2. Server Component Route Search Parameters

### `/admin/financial/invoices`
```typescript
interface InvoicesRouteParams {
  searchParams: Promise<{
    search?: string;
    status?: 'Paid' | 'Unpaid' | 'Overdue' | 'Draft';
    page?: string;
  }>;
}
```

### `/admin/financial/payments`
```typescript
interface PaymentsRouteParams {
  searchParams: Promise<{
    search?: string;
    mode?: string;
    page?: string;
  }>;
}
```

### `/admin/financial/refunds`
```typescript
interface RefundsRouteParams {
  searchParams: Promise<{
    search?: string;
    page?: string;
  }>;
}
```

---

## 3. View Props Contracts

```typescript
// src/components/admin/financial/views/InvoicesLedgerView.tsx
export interface InvoicesLedgerViewProps {
  invoices: SalesInvoiceRecord[];
  metrics: FinancialOverviewMetrics;
  staffRole: string;
  branchName: string;
}

// src/components/admin/financial/views/PaymentsLedgerView.tsx
export interface PaymentsLedgerViewProps {
  initialEntries: PaymentEntryRecord[];
  totalAmount: number;
  cashTotal: number;
  cardTotal: number;
  transferTotal: number;
  branchName: string;
}

// src/components/admin/financial/views/RefundsLedgerView.tsx
export interface RefundsLedgerViewProps {
  initialRecords: RefundCreditNoteRecord[];
  totalRefundAmount: number;
  branchName: string;
}

// src/components/admin/financial/views/ShiftCloseoutView.tsx
export interface ShiftCloseoutViewProps {
  summary: ShiftCloseoutSummary;
  staffName: string;
  branchName: string;
}
```
