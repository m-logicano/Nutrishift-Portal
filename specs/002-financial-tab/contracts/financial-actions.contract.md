# Contract: Financial Server Actions & API Interfaces

**Feature**: `002-financial-tab`  
**Date**: 2026-11-01  
**Status**: Approved  

---

## 1. Server Actions Interface (`src/actions/admin.ts`)

### `getFinancialOverviewAction`
Retrieves top-level KPIs, revenue breakdown, and current shift balance.

```typescript
export async function getFinancialOverviewAction(params?: {
  branch?: string;
  startDate?: string;
  endDate?: string;
}): Promise<{
  success: boolean;
  metrics: FinancialOverviewMetrics;
  error?: string;
}>;
```

**Preconditions**:
- User must be authenticated with role `admin` or `receptionist`.

**Postconditions**:
- Returns aggregated totals calculated from ERPNext `Sales Invoice` and `Payment Entry` documents.

---

### `getSalesInvoicesListAction`
Fetches a paginated, filterable list of sales invoices.

```typescript
export interface InvoicesFilterInput {
  searchQuery?: string;
  status?: 'All' | 'Paid' | 'Unpaid' | 'Overdue' | 'Partly Paid' | 'Return';
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
}

export async function getSalesInvoicesListAction(filters?: InvoicesFilterInput): Promise<{
  success: boolean;
  invoices: SalesInvoiceRecord[];
  totalCount: number;
  error?: string;
}>;
```

---

### `recordClinicPaymentAction`
Records a payment entry against an invoice or as an advance payment.

```typescript
export async function recordClinicPaymentAction(input: RecordPaymentInput): Promise<{
  success: boolean;
  paymentEntryId?: string;
  receiptData?: ReceiptData;
  error?: string;
}>;
```

**Preconditions**:
- `idempotencyKey` must be unique per payment attempt.
- `amount` must be greater than zero.
- `modeOfPayment` must be one of `Cash`, `Credit Card`, `Bank Transfer`, or `Insurance`.

**Postconditions**:
- Creates an ERPNext `Payment Entry` with `docstatus = 1`.
- If `invoiceId` is provided, links payment to the invoice and updates outstanding amount.
- Revalidates Next.js cache tags: `doctype-sales_invoice`, `doctype-payment_entry`.
- Returns compiled `ReceiptData` for immediate printing or WhatsApp dispatch.

---

### `getDailyShiftSummaryAction`
Calculates today's cash drawer balance and payment breakdown.

```typescript
export async function getDailyShiftSummaryAction(params: {
  date: string; // YYYY-MM-DD
  branch?: string;
}): Promise<{
  success: boolean;
  summary: ShiftCloseoutSummary;
  error?: string;
}>;
```

---

### `closeDailyShiftAction`
Submits and locks a shift closeout reconciliation report.

```typescript
export interface CloseDailyShiftInput {
  date: string;
  branch: string;
  shiftPeriod: 'morning' | 'evening' | 'full-day';
  actualCountedCash: number;
  notes?: string;
}

export async function closeDailyShiftAction(input: CloseDailyShiftInput): Promise<{
  success: boolean;
  closeoutId: string;
  discrepancy: number; // actualCountedCash - expectedCash
  error?: string;
}>;
```

**Preconditions**:
- Staff must be logged in as `admin` or `receptionist`.

**Postconditions**:
- Persists shift closeout to Redis key `financial:shift:<date>:<branch>:<period>`.
- Emits structured audit log with event type `FINANCIAL_SHIFT_CLOSEOUT`.

---

### `issueInvoiceRefundAction`
Issues an ERPNext Credit Note (Return Sales Invoice) for full or partial refund.

```typescript
export interface IssueRefundInput {
  invoiceId: string;
  amount: number;
  reason: string;
  idempotencyKey: string;
}

export async function issueInvoiceRefundAction(input: IssueRefundInput): Promise<{
  success: boolean;
  creditNoteId?: string;
  refundAmount?: number;
  currency?: string;
  error?: string;
}>;
```

**Preconditions**:
- Caller MUST have `admin` role (`requireStaff('admin')`). Non-admins receive `403 Forbidden`.
- Original invoice must have `docstatus = 1`.
- `amount` must not exceed `grand_total`.

**Postconditions**:
- Creates a submitted Credit Note in ERPNext (`is_return = 1`, `docstatus = 1`).
- Revalidates cache tags and records audit log.

---

## 2. Front-End Component Contracts

### `FinancialHubManager` (`src/components/admin/financial/FinancialHubManager.tsx`)
Root client component coordinating view tabs.

```typescript
export interface FinancialHubManagerProps {
  initialMetrics: FinancialOverviewMetrics;
  initialInvoices: SalesInvoiceRecord[];
  initialShiftSummary: ShiftCloseoutSummary;
  clinicBranches: string[];
  currentBranch: string;
  staffRole: string;
  staffName: string;
}
```

### `ReceiptPrintModal` (`src/components/admin/financial/ReceiptPrintModal.tsx`)
Thermal receipt modal supporting 80mm roll print and WhatsApp link.

```typescript
export interface ReceiptPrintModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  receipt: ReceiptData | null;
}
```
