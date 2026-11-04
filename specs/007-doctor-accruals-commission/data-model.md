# Data Model: Doctor Accruals & Commission Engine

**Feature**: `007-doctor-accruals-commission`  
**Status**: Draft  
**Date**: 2026-11-02  

---

## 1. Core Domain Types & Schemas

### 1.1 Commission Rule Entity (`CommissionRule`)

Defines the contractual compensation structure for a healthcare practitioner.

```typescript
import { z } from 'zod';

export const CommissionSchemeEnum = z.enum(['percentage', 'fixed_fee']);
export type CommissionScheme = z.infer<typeof CommissionSchemeEnum>;

export const ItemCommissionOverrideSchema = z.object({
  itemCode: z.string().min(1),
  itemName: z.string().optional(),
  scheme: CommissionSchemeEnum,
  rate: z.number().nonnegative(), // e.g. 30 for 30%, or 200 for 200 EGP
});
export type ItemCommissionOverride = z.infer<typeof ItemCommissionOverrideSchema>;

export const CommissionRuleSchema = z.object({
  practitionerId: z.string().min(1),
  practitionerName: z.string().min(1),
  defaultScheme: CommissionSchemeEnum.default('percentage'),
  defaultRate: z.number().nonnegative().default(50), // default: 50%
  itemOverrides: z.record(z.string(), ItemCommissionOverrideSchema).default({}),
  isActive: z.boolean().default(true),
  notes: z.string().optional().nullable(),
  updatedAt: z.string().datetime().optional(),
});
export type CommissionRule = z.infer<typeof CommissionRuleSchema>;
```

---

### 1.2 Accrual Line Item (`AccrualLineItem`)

Represents a single realized clinical transaction and its mathematical split between doctor and clinic.

```typescript
export const AccrualStatusEnum = z.enum(['pending', 'settled', 'reversed']);
export type AccrualStatus = z.infer<typeof AccrualStatusEnum>;

export const AccrualLineItemSchema = z.object({
  id: z.string(), // synthetic ID: `${invoiceId}-${itemCode}-${index}`
  postingDate: z.string(), // YYYY-MM-DD
  invoiceId: z.string(), // e.g. ACC-SINV-2026-00123
  patientName: z.string(),
  patientCode: z.string().optional().nullable(),
  practitionerId: z.string(),
  practitionerName: z.string(),
  itemCode: z.string(),
  itemName: z.string(),
  collectedAmount: z.number(), // Net realized collection in EGP
  paymentMode: z.string(), // 'Cash', 'Credit Card', 'InstaPay', etc.
  appliedScheme: CommissionSchemeEnum,
  appliedRate: z.number(),
  doctorShare: z.number(), // Amount payable to doctor
  clinicMargin: z.number(), // Amount retained by clinic
  isReturn: z.boolean().default(false), // true for credit notes
  status: AccrualStatusEnum.default('pending'),
  settlementVoucherId: z.string().optional().nullable(),
  settledAt: z.string().optional().nullable(),
});
export type AccrualLineItem = z.infer<typeof AccrualLineItemSchema>;
```

---

### 1.3 Practitioner Summary (`PractitionerAccrualSummary`)

Aggregated performance metrics for a specific practitioner over a selected date range.

```typescript
export interface PractitionerAccrualSummary {
  practitionerId: string;
  practitionerName: string;
  specialty?: string;
  totalEncounters: number;
  grossCollected: number;
  totalDoctorShare: number;
  totalClinicMargin: number;
  pendingDoctorShare: number;
  settledDoctorShare: number;
  effectiveCommissionRate: number; // (totalDoctorShare / grossCollected) * 100
  payoutSupplierName: string; // e.g. "Dr. Nada Ahmed (Practitioner)"
}
```

---

### 1.4 Accruals Overview Metrics (`AccrualsOverviewMetrics`)

Top-level KPI summary cards rendered on the Accruals Ledger View.

```typescript
export interface AccrualsOverviewMetrics {
  period: {
    startDate: string;
    endDate: string;
  };
  totalGrossRevenue: number;
  totalDoctorAccruals: number;
  totalClinicMargin: number;
  averageCommissionSplitPercent: number;
  activePractitionersCount: number;
  pendingDisbursementsCount: number;
  currency: string; // 'EGP'
}
```

---

### 1.5 Settlement Input & Result (`SettleAccrualsInput` & `SettlementResult`)

Payload required to execute a formal disbursement in ERPNext.

```typescript
export const SettleAccrualsInputSchema = z.object({
  practitionerId: z.string().min(1, 'Practitioner ID is required'),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Valid start date (YYYY-MM-DD) required'),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Valid end date (YYYY-MM-DD) required'),
  settlementAmount: z.number().positive('Settlement amount must be positive'),
  paidFromAccount: z.string().min(1, 'Payment source account is required'), // e.g. '1210 - Banque Misr Operating Account - NS'
  modeOfPayment: z.enum(['Bank Transfer', 'Cash', 'InstaPay']),
  referenceNo: z.string().optional().nullable(),
  remarks: z.string().optional().nullable(),
  idempotencyKey: z.string().min(8, 'Idempotency key required'),
});
export type SettleAccrualsInput = z.infer<typeof SettleAccrualsInputSchema>;

export interface SettlementResult {
  success: boolean;
  erpnextVoucherId: string; // e.g. 'ACC-PAY-2026-00892'
  settledAmount: number;
  settledVisitsCount: number;
  postingDate: string;
  practitionerName: string;
}
```

---

## 2. State Lifecycle & Transitions

```mermaid
stateDiagram-v2
    [*] --> Invoiced: Patient Bill Generated
    Invoiced --> Realized: Patient Pays at Reception (Payment Entry / POS)
    Invoiced --> [*]: Invoice Cancelled (No Accrual)
    
    state Realized {
        [*] --> AccruedPending: Dynamic Calculation
        AccruedPending --> Settled: Settle Period (Supplier Payment in ERPNext)
        AccruedPending --> Reversed: Patient Refund Issued (Credit Note)
        Settled --> Reconciled: Bank Statement Match
    }
```
