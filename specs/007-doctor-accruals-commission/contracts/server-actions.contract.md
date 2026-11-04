# Contract: Accruals Server Actions

**Feature**: `007-doctor-accruals-commission`  
**Status**: Draft  
**Date**: 2026-11-02  

---

## Server Action Signatures (`src/actions/financial-accruals.ts`)

All Server Actions strictly validate inputs via Zod and enforce RBAC guards (`requireStaff('admin', 'receptionist')` or `requireAdmin()`).

### 1. `getAccrualsLedgerAction`

Retrieves overview metrics, practitioner summaries, and detailed transaction line items for the specified filters.

```typescript
export interface GetAccrualsLedgerFilters {
  startDate?: string; // default: first day of current clinic month
  endDate?: string;   // default: today
  practitionerId?: string; // optional: filter to specific doctor
  status?: 'all' | 'pending' | 'settled';
  limit?: number;     // default: 100
}

export type GetAccrualsLedgerResponse = {
  success: true;
  data: {
    metrics: AccrualsOverviewMetrics;
    summaries: PractitionerAccrualSummary[];
    lineItems: AccrualLineItem[];
  };
} | {
  success: false;
  error: string;
};

export async function getAccrualsLedgerAction(
  filters: GetAccrualsLedgerFilters
): Promise<GetAccrualsLedgerResponse>;
```

---

### 2. `getPractitionerCommissionRulesAction`

Retrieves all configured commission rules across active practitioners.

```typescript
export type GetCommissionRulesResponse = {
  success: true;
  rules: Record<string, CommissionRule>;
} | {
  success: false;
  error: string;
};

export async function getPractitionerCommissionRulesAction(): Promise<GetCommissionRulesResponse>;
```

---

### 3. `savePractitionerCommissionRulesAction`

Updates commission rules for one or more practitioners. Restricted to `admin` role.

```typescript
export async function savePractitionerCommissionRulesAction(
  rules: Record<string, CommissionRule>
): Promise<{ success: boolean; error?: string }>;
```

---

### 4. `settlePractitionerAccrualsAction`

Executes a formal disbursement in ERPNext for a practitioner's pending balance over a date range.

```typescript
export async function settlePractitionerAccrualsAction(
  input: SettleAccrualsInput
): Promise<{
  success: boolean;
  voucherId?: string;
  error?: string;
}>;
```
