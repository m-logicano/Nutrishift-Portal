# Contract: Accruals UI & View Components

**Feature**: `007-doctor-accruals-commission`  
**Status**: Draft  
**Date**: 2026-11-02  

---

## 1. Top-Level View Component (`AccrualsLedgerView.tsx`)

Rendered at `/admin/financial/accruals` by Server Component `src/app/admin/financial/accruals/page.tsx`.

```typescript
export interface AccrualsLedgerViewProps {
  initialData: {
    metrics: AccrualsOverviewMetrics;
    summaries: PractitionerAccrualSummary[];
    lineItems: AccrualLineItem[];
    activePractitioners: Array<{ id: string; name: string }>;
  };
  initialFilters: {
    startDate: string;
    endDate: string;
    practitionerId?: string;
  };
  dict: Record<string, string>;
}
```

---

## 2. Practitioner Summary Table Component (`PractitionerAccrualsTable.tsx`)

Displays high-level earned balances per doctor with settlement triggers.

```typescript
export interface PractitionerAccrualsTableProps {
  summaries: PractitionerAccrualSummary[];
  onSettlePractitioner: (summary: PractitionerAccrualSummary) => void;
  currency: string;
}
```

---

## 3. Transaction Audit Ledger Component (`AccrualsAuditTable.tsx`)

Granular table showing transaction-level item splits.

```typescript
export interface AccrualsAuditTableProps {
  lineItems: AccrualLineItem[];
  currency: string;
  isLoading?: boolean;
}
```

---

## 4. Settlement Disbursement Modal (`SettleAccrualsDialog.tsx`)

Confirmation dialog allowing finance staff to verify total payable and post to ERPNext.

```typescript
export interface SettleAccrualsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  summary: PractitionerAccrualSummary | null;
  period: { startDate: string; endDate: string };
  onSettlementSuccess: (voucherId: string) => void;
}
```
