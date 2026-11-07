# Data Model: 034 - Reception Fee Collection Modal Redesign

## 1. Domain Entities & State Types

### Financial Snapshot (`AppointmentFinancialSnapshot`)
Exported from `@/modules/billing/types`:
```typescript
export interface AppointmentFinancialSnapshot {
  serviceFeeGross: number;        // Base service price (EGP)
  discountType: 'none' | 'percent' | 'fixed';
  discountValue: number;          // Percent (0-100) or Fixed EGP
  discountAmount: number;         // Computed discount in EGP
  netAmount: number;              // Final price to be paid
  paidAmount: number;             // Amount paid so far / collected
  remainingBalance: number;       // netAmount - paidAmount
  currency: 'EGP';
  paymentStatus: FinancialPaymentStatus;
  paymentMode?: PaymentMode;
  referenceNo?: string;           // Transaction ID / POS approval / InstaPay ref
  insuranceCompany?: string;
  insurancePolicyNo?: string;
  copayAmount?: number;
}
```

### Payment Statuses (`FinancialPaymentStatus`)
- `'Paid'`: Fully paid (`remainingBalance === 0`).
- `'Partially Paid'`: Paid amount > 0 but < netAmount.
- `'Unpaid'`: Paid amount === 0.
- `'Insurance'`: Covered by insurance policy.
- `'Free'`: Courtesy visit / re-examination (zero net fee).

### Payment Modes (`PaymentMode`)
- `'Cash'`: نقدي
- `'Card'`: فيزا / POS
- `'InstaPay'`: إنستاباي
- `'Vodafone Cash'`: فودافون كاش
- `'Bank Transfer'`: تحويل بنكي
- `'Insurance'`: تأمين طبي

---

## 2. Component State Model

### Collection Ledger Calculations
```typescript
// Total service price after discounts:
const netAmount = Math.max(0, gross - discountAmount);

// Historical payment recorded prior to this collection action:
const previouslyPaid = initialSnapshot?.paidAmount || 0;

// Balance outstanding to be collected:
const remainingDue = Math.max(0, netAmount - previouslyPaid);

// Projected balance after applying current input amount:
const projectedRemaining = Math.max(0, remainingDue - customPaidAmount);
```

### Preset Chip Model
```typescript
export interface PaymentPresetChip {
  id: 'full' | 'p50' | 'p25' | 'custom';
  label: string;
  badge?: string;
  computeAmount: (balanceDue: number) => number;
}
```
